import {
  Controller,
  Post,
  Get,
  Param,
  UseGuards,
  Request,
  Body,
  UseInterceptors,
  UploadedFile,
  ParseFloatPipe,
  ParseIntPipe,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ChainService } from './chain.service';

interface AuthRequest extends Request {
  user: { userId: string; email: string };
}

@Controller('chains')
@UseGuards(JwtAuthGuard)
export class ChainController {
  constructor(private chainService: ChainService) {}

  @Post('upload')
  @UseInterceptors(FileInterceptor('file'))
  async upload(
    @Request() req: AuthRequest,
    @UploadedFile() file: Express.Multer.File,
    @Body('symbol') symbol: string,
    @Body('expiry') expiry: string,
    @Body('spot') spotStr: string,
    @Body('lotSize') lotSizeStr: string,
    @Body('snapshotTime') snapshotTime: string,
  ) {
    if (!file) throw new BadRequestException('CSV file is required');
    if (!symbol || !expiry || !spotStr || !lotSizeStr || !snapshotTime) {
      throw new BadRequestException('symbol, expiry, spot, lotSize, snapshotTime are required');
    }

    const spot = parseFloat(spotStr);
    const lotSize = parseInt(lotSizeStr, 10);
    if (isNaN(spot) || isNaN(lotSize)) {
      throw new BadRequestException('spot and lotSize must be numbers');
    }

    return this.chainService.uploadChain(
      req.user.userId,
      file.buffer,
      symbol,
      expiry,
      spot,
      lotSize,
      snapshotTime,
    );
  }

  @Get()
  list(@Request() req: AuthRequest) {
    return this.chainService.listChains(req.user.userId);
  }

  @Get(':id')
  get(@Param('id') id: string, @Request() req: AuthRequest) {
    return this.chainService.getChain(id, req.user.userId);
  }
}
