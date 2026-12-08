import { Container } from "@/components/layout";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import { APP_CONFIG } from "@/lib/constants";

export default function Home() {
  return (
    <main className="flex flex-1 items-center py-16">
      <Container className="max-w-2xl">
        <Card>
          <CardHeader>
            <div className="mb-2 flex items-center gap-2">
              <Badge variant="info">Project Initialized</Badge>
              <Badge variant="success">Ready for Development</Badge>
            </div>
            <CardTitle className="text-2xl">{APP_CONFIG.name}</CardTitle>
            <CardDescription>{APP_CONFIG.systemTitle}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>{APP_CONFIG.description}</p>
            <p className="font-mono text-xs text-foreground">
              Stack: Next.js (App Router) · TypeScript · Tailwind CSS · ESLint
            </p>
          </CardContent>
        </Card>
      </Container>
    </main>
  );
}
