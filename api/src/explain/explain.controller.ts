import { Controller, Post, Body, UseGuards, Request } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ExplainService } from './explain.service';
import { ExplainContext } from './explain.provider';

interface AuthRequest extends Request {
  user: { userId: string; email: string };
}

@Controller('explain')
@UseGuards(JwtAuthGuard)
export class ExplainController {
  constructor(private explainService: ExplainService) {}

  @Post()
  explain(@Body() context: ExplainContext) {
    return this.explainService.explain(context);
  }
}
