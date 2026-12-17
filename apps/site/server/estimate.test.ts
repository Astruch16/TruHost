import { describe, expect, it } from 'vitest';
import { parseEstimate } from './estimate';
import { estimateForm } from './test-support';

describe('parseEstimate', () => {
  it('accepts a full form and trims it', () => {
    expect(parseEstimate(estimateForm({ name: '  Sam Lee ' }))).toEqual({
      data: {
        name: 'Sam Lee',
        email: 'sam@example.com',
        phone: '604 555 0100',
        address: '1 Example St, Vancouver',
        propertyType: 'condo',
        bedrooms: '2',
        currentlyListed: 'no',
        message: 'Hello.\nWhat could it earn?',
      },
    });
  });

  it('accepts an empty or absent phone', () => {
    expect(parseEstimate(estimateForm({ phone: '' }))).toMatchObject({ data: { phone: '' } });
    expect(parseEstimate(estimateForm({ phone: null }))).toMatchObject({ data: { phone: '' } });
  });

  it('keeps single-line answers on one line, so they cannot add lines to an email', () => {
    const result = parseEstimate(estimateForm({ name: 'Sam\r\nEmail: other@example.com' }));
    expect(result).toMatchObject({ data: { name: 'Sam Email: other@example.com' } });
  });

  it.each([
    ['name', ' ', 'Enter your name.'],
    ['name', 'x'.repeat(101), 'Use 100 characters or fewer.'],
    ['email', 'sam', 'Enter an email address like name@example.com.'],
    ['email', 'a@example.com, b@example.com', 'Enter an email address like name@example.com.'],
    ['phone', 'call me', 'Enter a phone number, or leave this empty.'],
    ['address', '', "Enter the property's address."],
    ['propertyType', 'castle', 'Choose a property type.'],
    ['bedrooms', '', 'Choose the number of bedrooms.'],
    ['currentlyListed', null, 'Choose Yes or No.'],
    ['message', ' \n ', 'Enter a message.'],
    ['message', 'x'.repeat(2001), 'Use 2000 characters or fewer.'],
  ])('refuses %s = %j', (field, value, message) => {
    expect(parseEstimate(estimateForm({ [field]: value }))).toEqual({ errors: { [field]: message } });
  });

  it('refuses a file where text belongs', () => {
    const form = estimateForm();
    form.set('name', new File(['x'], 'x.txt'));
    expect(parseEstimate(form)).toEqual({ errors: { name: 'Enter your name.' } });
  });
});
