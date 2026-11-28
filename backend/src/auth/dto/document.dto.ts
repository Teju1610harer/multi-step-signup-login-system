import { IsOptional, IsString, MaxLength } from 'class-validator';

export class DocumentDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  bio?: string;
}