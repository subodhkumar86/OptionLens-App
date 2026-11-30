import {
  Controller,
  Post,
  Get,
  Delete,
  Param,
  Body,
  UseGuards,
  Request,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { StrategyService } from './strategy.service';
import { CreateStrategyDto } from './strategy.dto';

interface AuthRequest extends Request {
  user: { userId: string; email: string };
}

@Controller('strategies')
@UseGuards(JwtAuthGuard)
export class StrategyController {
  constructor(private strategyService: StrategyService) {}

  @Post()
  create(@Request() req: AuthRequest, @Body() dto: CreateStrategyDto) {
    return this.strategyService.create(req.user.userId, dto);
  }

  @Get()
  list(@Request() req: AuthRequest) {
    return this.strategyService.list(req.user.userId);
  }

  @Get('presets')
  presets() {
    return this.strategyService.getPresets();
  }

  @Get(':id')
  get(@Param('id') id: string, @Request() req: AuthRequest) {
    return this.strategyService.get(id, req.user.userId);
  }

  @Get(':id/results')
  results(@Param('id') id: string, @Request() req: AuthRequest) {
    return this.strategyService.computeResults(id, req.user.userId);
  }

  @Delete(':id')
  delete(@Param('id') id: string, @Request() req: AuthRequest) {
    return this.strategyService.delete(id, req.user.userId);
  }
}
