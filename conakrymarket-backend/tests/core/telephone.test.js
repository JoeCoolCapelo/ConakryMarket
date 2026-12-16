const { normaliserTelephone } = require('../../src/core/telephone');

test.each(['+224 621 23 45 67', '00224621234567', '621234567', '621-23-45-67', '(621) 23.45.67', '224 621 23 45 67'])(
  'normalise %s', (brut) => expect(normaliserTelephone(brut)).toBe('+224621234567'));
test.each(['12345', '721234567', '+33612345678', '6212345678', '', 'abc'])(
  'refuse %s', (brut) => expect(normaliserTelephone(brut)).toBeNull());
