import type { AppContext } from '../context.js';
import type { AuthUser } from '../types.js';

export async function logActivity(
  ctx: AppContext,
  user: Pick<AuthUser, 'id'> | null,
  action: string,
  description: string,
  metadata: Record<string, unknown> = {},
): Promise<void> {
  await ctx.repo.logActivity({ userId: user?.id ?? null, action, description, metadata });
}
