import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isBcryptHash,
  hashPassword,
  comparePassword,
  sanitizeUser,
  sanitizeUsers,
} from '../src/utils/authSecurity.ts';
import { validateEmail, sanitizeLetterOnlyInput } from '../src/utils/emailValidation.ts';
import { validateName, detectNameScript, filterLettersOnly } from '../src/utils/nameValidation.ts';
import {
  evaluatePasswordStrength,
  validateStrongPassword,
  validatePasswordMatch,
  generateStrongPassword,
} from '../src/utils/passwordHelper.ts';
import { INITIAL_USERS } from '../src/data/initialData.ts';

test('authSecurity: bcrypt hashing, verification, and legacy rehash detection', async () => {
  const plain = 'Ameco@2026!';
  assert.equal(isBcryptHash(plain), false);

  const hashed = await hashPassword(plain);
  assert.equal(isBcryptHash(hashed), true);
  assert.equal(await hashPassword(hashed), hashed);

  const matchOk = await comparePassword(plain, hashed);
  assert.deepEqual(matchOk, { matches: true, needsRehash: false });

  const matchWrong = await comparePassword('Wrong@123', hashed);
  assert.deepEqual(matchWrong, { matches: false, needsRehash: false });

  const legacyMatch = await comparePassword('oldpass', 'oldpass');
  assert.deepEqual(legacyMatch, { matches: true, needsRehash: true });
});

test('authSecurity: sanitizeUser and sanitizeUsers strip password fields', () => {
  const raw = {
    id: 'USR-1',
    fullName: 'Abebe Kebede',
    email: 'abebe@ameco.et',
    role: 'Citizen' as const,
    password: 'SecretPassword@123',
  };

  const clean = sanitizeUser(raw);
  assert.equal('password' in clean, false);
  assert.equal(clean.email, 'abebe@ameco.et');

  const cleanedList = sanitizeUsers([raw] as any);
  assert.equal(cleanedList.length, 1);
  assert.equal('password' in cleanedList[0], false);
});

test('emailValidation: validates formal emails and flags domain typos', () => {
  assert.equal(validateEmail('admin@ameco.et').isValid, true);
  assert.equal(validateEmail('citizen.user@gmail.com').isValid, true);

  assert.equal(validateEmail('').isValid, false);
  assert.equal(validateEmail('no-at-symbol.com').isValid, false);
  assert.equal(validateEmail('a@@ameco.et').isValid, false);
  assert.equal(validateEmail('bad email@ameco.et').isValid, false);
  assert.equal(validateEmail('user@domain').isValid, false);
  assert.equal(validateEmail('user@domain.c').isValid, false);

  const gmailTypo = validateEmail('person@gmai.com');
  assert.equal(gmailTypo.isValid, true);
  assert.equal(gmailTypo.suggestion, 'person@gmail.com');

  const amecoTypo = validateEmail('desk@ameco.org.et');
  assert.equal(amecoTypo.suggestion, 'desk@ameco.et');

  assert.equal(sanitizeLetterOnlyInput('Abebe123!@# ከበደ'), 'Abebe ከበደ');
});

test('nameValidation: supports English and Amharic script rules', () => {
  assert.equal(validateName('Abebe Kebede').isValid, true);
  assert.equal(validateName('አበበ ከበደ', 'ሙሉ ስም', 'am').isValid, true);

  assert.equal(validateName('abebe kebede').isValid, false);
  assert.equal(validateName('Abebe 123').isValid, false);
  assert.equal(validateName('A').isValid, false);
  assert.equal(validateName('').isValid, false);

  assert.equal(detectNameScript('Abebe'), 'english');
  assert.equal(detectNameScript('አበበ'), 'amharic');
  assert.equal(detectNameScript('Abebe አበበ'), 'mixed');
  assert.equal(detectNameScript('   '), 'none');

  const filtered = filterLettersOnly('Abebe99');
  assert.equal(filtered.cleaned, 'Abebe');
  assert.equal(filtered.hadInvalidChar, true);
});

test('passwordHelper: evaluates strength, policy rules, match, and generator', () => {
  assert.equal(evaluatePasswordStrength('123').isStrong, false);
  assert.equal(evaluatePasswordStrength('Ameco@2026').isStrong, true);
  assert.equal(evaluatePasswordStrength('Ameco@2026').label, 'Strong');

  assert.equal(validateStrongPassword('weak').isValid, false);
  assert.equal(validateStrongPassword('Ameco@2026').isValid, true);

  assert.equal(validatePasswordMatch('Ameco@2026', 'Ameco@2026').isValid, true);
  assert.equal(validatePasswordMatch('Ameco@2026', 'Other@2026').isValid, false);

  const generated = generateStrongPassword();
  assert.equal(validateStrongPassword(generated).isValid, true);
});

test('initialData: contains unique users, 7 partner institutions, and separate publishers', () => {
  const ids = INITIAL_USERS.map((u) => u.id);
  assert.equal(new Set(ids).size, ids.length, 'Duplicate user IDs found in INITIAL_USERS');

  const institutions = INITIAL_USERS.filter((u) => u.role === 'Institution');
  assert.ok(institutions.length >= 7, `Expected at least 7 partner institutions, found ${institutions.length}`);
  for (const requiredId of ['INST-001', 'INST-006', 'INST-007', 'INST-008', 'INST-009', 'INST-010', 'INST-011']) {
    assert.ok(
      institutions.some((i) => i.id === requiredId),
      `Missing partner institution ${requiredId}`
    );
  }

  const publishers = INITIAL_USERS.filter((u) => u.role === 'Publisher');
  assert.ok(publishers.length >= 1, 'Expected at least 1 newsroom publisher');
  for (const p of publishers) {
    assert.notEqual(p.role, 'Institution');
  }
});
