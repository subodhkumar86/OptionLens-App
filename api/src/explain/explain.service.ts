import { Injectable } from '@nestjs/common';
import { ExplainContext, ExplainProvider, MockExplainProvider, OpenAIExplainProvider } from './explain.provider';

@Injectable()
export class ExplainService {
  private provider: ExplainProvider;

  constructor() {
    const hasOpenAI = !!process.env.OPENAI_API_KEY;
    this.provider = hasOpenAI ? new OpenAIExplainProvider() : new MockExplainProvider();
  }

  explain(context: ExplainContext): Promise<string> {
    return this.provider.explain(context);
  }
}
