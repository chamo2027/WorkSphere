import jwt from 'jsonwebtoken';

export function generateToken(user) {
  const secret = process.env.JWT_SECRET || 'worksphere_dev_secret_change_in_production';
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';
  return jwt.sign(
    { id: user._id.toString(), role: user.role },
    secret,
    { expiresIn }
  );
}
