import { Link } from "react-router-dom";
import { Button, Card, CardBody, CardHeader } from "@heroui/react";

export default function Home() {
  return (
    <div className="space-y-6">
      <Card shadow="sm">
        <CardHeader className="flex flex-col items-start gap-2">
          <h1 className="text-2xl font-semibold">Joy Novel Polisher</h1>
          <p className="text-sm text-default-500">
            小说润色工作台（本地单机）
          </p>
        </CardHeader>
        <CardBody className="flex flex-col gap-3">
          <p className="text-sm text-default-600">
            进入工作台查看原稿、润色、讨论与最终输出。
          </p>
          <div>
            <Button as={Link} color="primary" to="/workspace">
              进入工作台
            </Button>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
