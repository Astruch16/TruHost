import { z } from 'zod';
import { BEDROOMS, CURRENTLY_LISTED, MAX_LENGTH, PROPERTY_TYPES } from '../src/lib/estimate-options';

/** One line of text: trimmed, with line breaks and other control characters turned into spaces. */
const line = (max: number, missing: string) =>
  z
    .string({ error: missing })
    .transform((value) => value.replace(/[\p{Cc}\s]+/gu, ' ').trim())
    .pipe(z.string().min(1, missing).max(max, `Use ${max} characters or fewer.`));

const choice = (options: readonly { value: string }[], missing: string) =>
  z.enum(options.map((option) => option.value) as [string, ...string[]], { error: missing });

/** What the estimate form sends. Every message is fixed text, safe to show as is. */
export const estimateSchema = z.object({
  name: line(MAX_LENGTH.name, 'Enter your name.'),
  email: line(MAX_LENGTH.email, 'Enter your email address.').pipe(
    z.email('Enter an email address like name@example.com.'),
  ),
  phone: z
    .string()
    .trim()
    .max(MAX_LENGTH.phone, `Use ${MAX_LENGTH.phone} characters or fewer.`)
    .regex(/^[\d\s()+.\-extEXT#]*$/, 'Enter a phone number, or leave this empty.')
    .default(''),
  address: line(MAX_LENGTH.address, "Enter the property's address."),
  propertyType: choice(PROPERTY_TYPES, 'Choose a property type.'),
  bedrooms: choice(BEDROOMS, 'Choose the number of bedrooms.'),
  currentlyListed: choice(CURRENTLY_LISTED, 'Choose Yes or No.'),
  message: z
    .string({ error: 'Enter a message.' })
    .trim()
    .min(1, 'Enter a message.')
    .max(MAX_LENGTH.message, `Use ${MAX_LENGTH.message} characters or fewer.`),
});

export type Estimate = z.infer<typeof estimateSchema>;
export type FieldErrors = Partial<Record<keyof Estimate, string>>;

export function parseEstimate(form: FormData): { data: Estimate } | { errors: FieldErrors } {
  const result = estimateSchema.safeParse(Object.fromEntries(form));
  if (result.success) return { data: result.data };
  const errors: FieldErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0] as keyof Estimate;
    errors[field] ??= issue.message;
  }
  return { errors };
}
