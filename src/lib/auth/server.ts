import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "@/lib/db";
import { user, session, account, verification } from "@/lib/db/auth-schema";
import { workspaces, memberships, projects } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

// BETTER_AUTH_URL must be an absolute URL. Fall back to the deployment URL on
// Vercel (preview deploys get their own host) and tolerate a missing protocol.
function resolveBaseURL(): string | undefined {
  const raw =
    process.env.BETTER_AUTH_URL ??
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined);
  if (!raw) return undefined;
  return /^https?:\/\//.test(raw) ? raw : `https://${raw}`;
}

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: { user, session, account, verification },
  }),
  emailAndPassword: {
    enabled: true,
  },
  baseURL: resolveBaseURL(),
  databaseHooks: {
    user: {
      create: {
        after: async (createdUser) => {
          // Create default workspace and membership for new user
          await db.transaction(async (tx) => {
            // Check if user already has a workspace (idempotent)
            const existingMembership = await tx
              .select()
              .from(memberships)
              .where(eq(memberships.userId, createdUser.id))
              .limit(1);

            if (existingMembership.length > 0) {
              return; // User already has a workspace, skip creation
            }

            // Create default workspace
            const workspaceName = createdUser.name
              ? `${createdUser.name}'s Workspace`
              : "My Workspace";

            const [workspace] = await tx
              .insert(workspaces)
              .values({
                name: workspaceName,
              })
              .returning();

            // Create owner membership
            await tx.insert(memberships).values({
              userId: createdUser.id,
              workspaceId: workspace.id,
              role: "owner",
            });

            // Create default project
            await tx.insert(projects).values({
              workspaceId: workspace.id,
              name: "Default Project",
            });
          });
        },
      },
    },
  },
});
