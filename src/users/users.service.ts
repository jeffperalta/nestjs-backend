import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import * as bcrypt from 'bcrypt';

const SALT_ROUNDS = 10;

// Reusable select that hides password everywhere
const userPublicSelect = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreateUserDto) {
    const hash = await bcrypt.hash(dto.password, SALT_ROUNDS);
    try {
      return await this.prisma.user.create({
        data: { ...dto, password: hash },
        select: userPublicSelect,
      });
    } catch (e: any) {
      // Unique email violation
      if (e.code === 'P2002' && e.meta?.target?.includes('email')) {
        throw new ConflictException('Email already in use');
      }
      throw e;
    }
  }

  findAll() {
    return this.prisma.user.findMany({
      select: userPublicSelect,
      orderBy: { id: 'asc' },
    });
  }

  async findOne(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: userPublicSelect,
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async update(id: number, dto: UpdateUserDto) {
    // prepare data (hash password if provided)
    const data: any = { ...dto };
    if (dto.password) {
      data.password = await bcrypt.hash(dto.password, SALT_ROUNDS);
    }
    try {
      return await this.prisma.user.update({
        where: { id },
        data,
        select: userPublicSelect,
      });
    } catch (e: any) {
      if (e.code === 'P2002' && e.meta?.target?.includes('email')) {
        throw new ConflictException('Email already in use');
      }
      if (e.code === 'P2025') throw new NotFoundException('User not found');
      throw e;
    }
  }

  async remove(id: number) {
    try {
      await this.prisma.user.delete({ where: { id } });
      return { success: true };
    } catch (e: any) {
      if (e.code === 'P2025') throw new NotFoundException('User not found');
      throw e;
    }
  }
}