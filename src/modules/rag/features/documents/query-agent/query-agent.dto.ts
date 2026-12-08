import { IsNotEmpty, IsString } from 'class-validator';

export class QueryAgentDto {
  @IsString()
  @IsNotEmpty({ message: 'Query string is required.' })
  query!: string;
}

