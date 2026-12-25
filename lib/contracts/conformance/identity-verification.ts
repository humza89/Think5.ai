import type { IdentityVerificationProvider } from "../identity-verification";
import { guard, expectRejects, type Violations } from "./shared";

/**
 * Verifies that an IdentityVerificationProvider correctly creates inquiries,
 * retrieves statuses, and validates signatures.
 */
export async function runIdentityVerificationConformance(name: string, factory: () => IdentityVerificationProvider): Promise<Violations> {
  const violations: Violations = [];
  const provider = factory();

  await guard(async () => {
    if (!provider.name) violations.push(`${name}: provider must have a name`);

    const inquiry = await provider.createInquiry({
      userId: "u-test-1",
      email: "test@think5.ai",
      name: "Test Expert",
    });

    if (!inquiry.inquiryId) violations.push(`${name}: createInquiry must return an inquiryId`);
    if (!inquiry.status) violations.push(`${name}: createInquiry must return a status`);
    if (inquiry.userId !== "u-test-1") violations.push(`${name}: createInquiry must preserve userId`);

    const fetched = await provider.getInquiryStatus(inquiry.inquiryId);
    if (fetched.inquiryId !== inquiry.inquiryId) {
      violations.push(`${name}: getInquiryStatus returned mismatched inquiryId`);
    }

    await expectRejects(
      () => provider.getInquiryStatus("non-existent-inquiry-id"),
      `${name}: getInquiryStatus with invalid id`,
      violations
    );

    const sigCheck = provider.verifyWebhookSignature("test-sig", "{}");
    if (typeof sigCheck !== "boolean") {
      violations.push(`${name}: verifyWebhookSignature must return a boolean`);
    }
  }, "identity verification lifecycle", violations);

  return violations;
}
