import type { LoginInput, RegisterInput, UserDto } from '@memorymap/shared';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { UserModel, type UserDocument } from '../models/user';
import { AppError, isDuplicateKeyError, unauthorized } from '../utils/errors';

const BCRYPT_ROUNDS = 12;
const ALGORITHM = 'HS256';
/** Compared when the email is unknown, so both failures take similar time. */
const DUMMY_HASH = bcrypt.hashSync('no-account-uses-this-password', BCRYPT_ROUNDS);

export const toUserDto = (user: UserDocument): UserDto => ({
  id: user.id,
  name: user.name,
  email: user.email,
  retainGps: user.retainGps,
  isDemo: user.isDemo,
  createdAt: user.createdAt.toISOString(),
});

export async function registerUser(input: RegisterInput): Promise<UserDto> {
  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  try {
    return toUserDto(
      await UserModel.create({ name: input.name, email: input.email, passwordHash }),
    );
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError(409, 'EMAIL_IN_USE', 'An account with this email already exists');
    }
    throw error;
  }
}

export async function loginUser({ email, password }: LoginInput): Promise<UserDto> {
  const user = await UserModel.findOne({ email }).select('+passwordHash');
  const matches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !matches) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'The email or password is incorrect');
  }
  return toUserDto(user);
}

export async function getUser(userId: string): Promise<UserDto> {
  const user = await UserModel.findById(userId);
  if (!user) throw unauthorized();
  return toUserDto(user);
}

export async function updatePreferences(userId: string, retainGps: boolean): Promise<UserDto> {
  const user = await UserModel.findByIdAndUpdate(
    userId,
    { retainGps },
    { returnDocument: 'after' },
  );
  if (!user) throw unauthorized();
  return toUserDto(user);
}

export const signSession = (userId: string, secret: string, days: number): string =>
  jwt.sign({}, secret, { subject: userId, expiresIn: days * 86_400, algorithm: ALGORITHM });

/** Returns the user id, or null when the token is missing, altered or expired. */
export function verifySession(token: unknown, secret: string): string | null {
  if (typeof token !== 'string') return null;
  try {
    const payload = jwt.verify(token, secret, { algorithms: [ALGORITHM] });
    return typeof payload === 'object' && payload.sub ? payload.sub : null;
  } catch {
    return null;
  }
}
