import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../config/env.js";
import type { AuthTokens, PublicUser } from "../types/index.js";

type JwtUser = Pick<PublicUser, "id" | "name" | "email" | "role">;

function signToken(user: JwtUser, secret: string, expiresIn: string) {
  const payload = {
    sub: user.id,
    name: user.name,
    email: user.email,
    role: user.role
  };

  return jwt.sign(payload, secret, { expiresIn } as SignOptions);
}

export function createTokens(user: JwtUser): AuthTokens {
  return {
    accessToken: signToken(user, env.JWT_ACCESS_SECRET, env.JWT_ACCESS_EXPIRES_IN),
    refreshToken: signToken(user, env.JWT_REFRESH_SECRET, env.JWT_REFRESH_EXPIRES_IN)
  };
}

export function verifyAccessToken(token: string) {
  return jwt.verify(token, env.JWT_ACCESS_SECRET) as jwt.JwtPayload & JwtUser;
}

export function verifyRefreshToken(token: string) {
  return jwt.verify(token, env.JWT_REFRESH_SECRET) as jwt.JwtPayload & JwtUser;
}
