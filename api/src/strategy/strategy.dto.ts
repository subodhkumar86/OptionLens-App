import {
  IsString,
  IsArray,
  ValidateNested,
  IsIn,
  IsNumber,
  IsInt,
  Min,
  Max,
  ArrayMinSize,
  ArrayMaxSize,
} from 'class-validator';
import { Type } from 'class-transformer';

export class LegDto {
  @IsIn(['BUY', 'SELL'])
  side!: 'BUY' | 'SELL';

  @IsIn(['CE', 'PE'])
  optionType!: 'CE' | 'PE';

  @IsNumber()
  @Min(0)
  strike!: number;

  @IsInt()
  @Min(1)
  @Max(100)
  lots!: number;

  @IsNumber()
  @Min(0)
  premium!: number;
}

export class CreateStrategyDto {
  @IsString()
  name!: string;

  @IsString()
  chainId!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => LegDto)
  @ArrayMinSize(1)
  @ArrayMaxSize(4)
  legs!: LegDto[];
}
