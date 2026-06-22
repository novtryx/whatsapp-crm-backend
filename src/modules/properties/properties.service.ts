import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like, FindOptionsWhere } from 'typeorm';
import { Property } from './property.entity';
import { CreatePropertyDto } from './dto/create-property.dto';
import { UpdatePropertyDto } from './dto/update-property.dto';
import { PropertiesQueryDto } from './dto/properties-query.dto';
import { paginate } from '../../common/dto/pagination.dto';

@Injectable()
export class PropertiesService {
  constructor(
    @InjectRepository(Property)
    private propertyRepository: Repository<Property>,
  ) {}

  // ── Create Property ────────────────────────────────────────────────────

  async create(workspaceId: string, dto: CreatePropertyDto) {
    const property = this.propertyRepository.create({
      ...dto,
      workspaceId,
    });

    return this.propertyRepository.save(property);
  }

  // ── List Properties ────────────────────────────────────────────────────

  async findAll(workspaceId: string, query: PropertiesQueryDto) {
    const where: FindOptionsWhere<Property> = { workspaceId };

    if (query.type) where.type = query.type as any;
    if (query.status) where.status = query.status as any;
    if (query.search) where.title = Like(`%${query.search}%`);

    const [items, total] = await this.propertyRepository.findAndCount({
      where,
      order: { createdAt: 'DESC' },
      take: query.limit,
      skip: query.skip,
    });

    return paginate(items, total, query);
  }

  // ── Get Single Property ────────────────────────────────────────────────

  async findOne(workspaceId: string, propertyId: string) {
    const property = await this.propertyRepository.findOne({
      where: { id: propertyId, workspaceId },
    });

    if (!property) {
      throw new NotFoundException('Property not found');
    }

    return property;
  }

  // ── Update Property ────────────────────────────────────────────────────

  async update(workspaceId: string, propertyId: string, dto: UpdatePropertyDto) {
    const property = await this.findOne(workspaceId, propertyId);

    const updateData: Partial<Property> = {};

    if (dto.title !== undefined) updateData.title = dto.title;
    if (dto.type !== undefined) updateData.type = dto.type;
    if (dto.status !== undefined) updateData.status = dto.status;
    if (dto.price !== undefined) updateData.price = dto.price;
    if (dto.location !== undefined) updateData.location = dto.location;
    if (dto.area !== undefined) updateData.area = dto.area;
    if (dto.bedrooms !== undefined) updateData.bedrooms = dto.bedrooms;
    if (dto.bathrooms !== undefined) updateData.bathrooms = dto.bathrooms;
    if (dto.description !== undefined) updateData.description = dto.description;
    if (dto.features !== undefined) updateData.features = dto.features;

    await this.propertyRepository.update(propertyId, updateData);

    return this.findOne(workspaceId, propertyId);
  }

  // ── Delete Property ────────────────────────────────────────────────────

  async remove(workspaceId: string, propertyId: string) {
    const property = await this.findOne(workspaceId, propertyId);

    await this.propertyRepository.delete(property.id);

    return { message: 'Property deleted successfully' };
  }

  // ── Add Image URLs ─────────────────────────────────────────────────────

  async addImages(workspaceId: string, propertyId: string, imageUrls: string[]) {
    const property = await this.findOne(workspaceId, propertyId);

    const existingImages = property.imageUrls ?? [];
    const updatedImages = [...existingImages, ...imageUrls];

    await this.propertyRepository.update(propertyId, {
      imageUrls: updatedImages,
    });

    return this.findOne(workspaceId, propertyId);
  }

  // ── Remove Image URL ───────────────────────────────────────────────────

  async removeImage(workspaceId: string, propertyId: string, imageUrl: string) {
    const property = await this.findOne(workspaceId, propertyId);

    const updatedImages = (property.imageUrls ?? []).filter(
      (url) => url !== imageUrl,
    );

    await this.propertyRepository.update(propertyId, {
      imageUrls: updatedImages,
    });

    return this.findOne(workspaceId, propertyId);
  }
}