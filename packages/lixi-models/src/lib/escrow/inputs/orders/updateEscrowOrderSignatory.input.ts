import { Field, Float, InputType, registerEnumType } from '@nestjs/graphql';
import { IsNotEmpty, IsOptional } from 'class-validator';

@InputType()
export class UpdateEscrowOrderSignatoryInput {
  @Field(() => String)
  @IsNotEmpty()
  orderId: string;

  @Field(() => EscrowOrderAction)
  @IsNotEmpty()
  action: EscrowOrderAction;

  @Field(() => String)
  @IsNotEmpty()
  signatory: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  signatoryOwnerHash160?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  signatoryOwnerFeeHash160?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  signatoryOwnerBuyerDepositFeeHash160?: string;

  @Field(() => Float, { nullable: true })
  @IsOptional()
  sellerDonateAmount?: number;

  @Field(() => Float, { nullable: true })
  @IsOptional()
  buyerDonateAmount?: number;

  @Field(() => String, { nullable: true })
  @IsOptional()
  socketId?: string;
}

export enum EscrowOrderAction {
  BUYER_CONFIRM_RECEIPT = 'BUYER_CONFIRM_RECEIPT',
  RELEASE = 'RELEASE',
  RETURN = 'RETURN',
  RETURN_FEE = 'RETURN_FEE',
  RETURN_BUYER_FEE = 'RETURN_BUYER_FEE',
  /** Buyer confirms receipt for external payment - releases collateral back to seller */
  BUYER_CONFIRM_RECEIPT = 'BUYER_CONFIRM_RECEIPT'
}

registerEnumType(EscrowOrderAction, {
  name: 'EscrowOrderAction',
  description: 'The action of escrow order.'
});
