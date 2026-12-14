"use client";

import { Fragment, useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Breadcrumb,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

type Crumb = {
  label: string;
  href?: string;
};

function buildCrumbs(
  pathname: string,
  projectNames: Record<string, string>,
  kbNames: Record<string, string>,
): Crumb[] {
  const parts = pathname.split("/").filter(Boolean);
  const crumbs: Crumb[] = [{ label: "Dashboard", href: "/dashboard" }];

  // /projects, /projects/[projectId], /projects/[projectId]/knowledge-bases/[kbId]
  if (parts[0] === "projects") {
    crumbs.push({ label: "Projects", href: parts[1] ? "/projects" : undefined });

    if (parts[1]) {
      const projectId = parts[1];
      const projectLabel = projectNames[projectId] ?? projectId.slice(0, 8);
      const kbId = parts[2] === "knowledge-bases" ? parts[3] : undefined;

      crumbs.push({
        label: projectLabel,
        href: kbId ? `/projects/${projectId}` : undefined,
      });

      if (kbId) {
        crumbs.push({ label: kbNames[kbId] ?? kbId.slice(0, 8) });
      }
    }
  }

  // /calls, /calls/[id]
  if (parts[0] === "calls") {
    crumbs.push({ label: "Calls", href: parts[1] ? "/calls" : undefined });
    if (parts[1]) {
      crumbs.push({ label: parts[1].slice(0, 8) });
    }
  }

  return crumbs;
}

export function DashboardBreadcrumbs({
  projectNames = {},
  kbNames = {},
}: {
  projectNames?: Record<string, string>;
  kbNames?: Record<string, string>;
}) {
  const pathname = usePathname();
  const crumbs = useMemo(
    () => buildCrumbs(pathname ?? "", projectNames, kbNames),
    [pathname, projectNames, kbNames],
  );

  return (
    <Breadcrumb>
      <BreadcrumbList>
        {crumbs.map((crumb, index) => {
          const isLast = index === crumbs.length - 1;
          return (
            <Fragment key={`${crumb.label}-${index}`}>
              {index > 0 && <BreadcrumbSeparator />}
              <BreadcrumbItem>
                {crumb.href && !isLast ? (
                  <BreadcrumbLink asChild>
                    <Link href={crumb.href}>{crumb.label}</Link>
                  </BreadcrumbLink>
                ) : (
                  <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
                )}
              </BreadcrumbItem>
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
