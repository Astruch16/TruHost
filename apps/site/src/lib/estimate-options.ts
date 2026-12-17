/** The estimate form's choices: the form draws them (components/ContactForm.astro) and the server accepts only them. */
export const PROPERTY_TYPES = [
  { value: 'house', label: 'House' },
  { value: 'townhouse', label: 'Townhouse' },
  { value: 'condo', label: 'Condo or apartment' },
  { value: 'suite', label: 'Suite' },
  { value: 'cabin', label: 'Cabin' },
  { value: 'other', label: 'Other' },
] as const;

export const BEDROOMS = [
  { value: 'studio', label: 'Studio' },
  { value: '1', label: '1' },
  { value: '2', label: '2' },
  { value: '3', label: '3' },
  { value: '4', label: '4' },
  { value: '5', label: '5' },
  { value: '6+', label: '6 or more' },
] as const;

export const CURRENTLY_LISTED = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
] as const;

/** Longest accepted value for each free-text field. The inputs stop typing there and the server refuses more. */
export const MAX_LENGTH = { name: 100, email: 254, phone: 40, address: 200, message: 2000 } as const;
