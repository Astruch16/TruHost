import { BEDROOMS, CURRENTLY_LISTED, PROPERTY_TYPES } from '../src/lib/estimate-options';
import type { Estimate } from './estimate';

/** The fields of Resend's send-email request that we use. Plain text only, so nothing a visitor types is ever HTML. */
export interface Email {
  from: string;
  to: string;
  reply_to: string;
  subject: string;
  text: string;
}

const label = (options: readonly { value: string; label: string }[], value: string) =>
  options.find((option) => option.value === value)?.label ?? value;

/** The submission, to us. Replying answers the person. */
export function leadEmail(lead: Estimate, from: string, to: string): Email {
  return {
    from,
    to,
    reply_to: lead.email,
    subject: `Revenue estimate request: ${lead.address}`,
    text: [
      `Name: ${lead.name}`,
      `Email: ${lead.email}`,
      `Phone: ${lead.phone || 'Not given'}`,
      `Property address: ${lead.address}`,
      `Property type: ${label(PROPERTY_TYPES, lead.propertyType)}`,
      `Bedrooms: ${label(BEDROOMS, lead.bedrooms)}`,
      `Currently listed: ${label(CURRENTLY_LISTED, lead.currentlyListed)}`,
      '',
      'Message:',
      lead.message,
    ].join('\n'),
  };
}

/**
 * The confirmation, to the address on the form. Anyone can type anyone's address, so it repeats nothing from the form:
 * otherwise it could be used to send strangers a message of the sender's choosing. Draft wording.
 */
export function confirmationEmail(lead: Estimate, from: string, replyTo: string): Email {
  return {
    from,
    to: lead.email,
    reply_to: replyTo,
    subject: 'We got your revenue estimate request',
    text: [
      'Hello,',
      '',
      'Thanks for asking TruHost for a free revenue estimate. We have your details and will reply by email.',
      '',
      "If you didn't ask for this, you can ignore this email.",
      '',
      'TruHost',
    ].join('\n'),
  };
}
