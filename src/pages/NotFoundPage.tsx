import { Compass } from "lucide-react";
import { Link } from "react-router";
import { Button, EmptyState, Page } from "@/components/ui";

export function NotFoundPage() {
  return (
    <Page>
      <EmptyState
        icon={<Compass size={20} />}
        title="Không tìm thấy trang"
        description="Trang bạn yêu cầu không tồn tại."
        action={
          <Link to="/">
            <Button variant="primary">Về trang tổng quan</Button>
          </Link>
        }
      />
    </Page>
  );
}
