import { useState } from "react";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  FileButton,
  Group,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import {
  meAssetsControllerRemove,
  meAssetsControllerReplace,
} from "@starter/api/generated";
import { getApiErrorMessage } from "@/lib/api-error";
import { useMe } from "@/lib/me";

const ACCEPT = "image/png,image/jpeg,image/webp";

type AssetKind = "avatar" | "background";

/** 头像 / 个人背景：上传即替换，删除恢复默认，读取走签名 URL */
export const AssetsCard = () => {
  const { me, refresh } = useMe();
  const [busy, setBusy] = useState<AssetKind | null>(null);
  const [error, setError] = useState<string | null>(null);

  const upload = async (kind: AssetKind, file: File | null) => {
    if (!file) return;
    setBusy(kind);
    setError(null);
    try {
      const res = await meAssetsControllerReplace({
        path: { kind },
        body: { file },
      });
      if (res.error || !res.data) {
        setError(
          getApiErrorMessage(res.error, "上传失败：只支持 PNG / JPEG / WebP"),
        );
        return;
      }
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "上传失败");
    } finally {
      setBusy(null);
    }
  };

  const remove = async (kind: AssetKind) => {
    setBusy(kind);
    setError(null);
    try {
      const res = await meAssetsControllerRemove({ path: { kind } });
      if (res.error) {
        setError(getApiErrorMessage(res.error, "删除失败"));
        return;
      }
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "删除失败");
    } finally {
      setBusy(null);
    }
  };

  if (!me) return null;

  const initial = (me.displayName ?? me.email ?? "我").slice(0, 1);

  return (
    <Card withBorder padding="lg">
      <Stack gap="md">
        <Title order={4}>头像与背景</Title>
        <Text size="sm" c="dimmed">
          支持 PNG / JPEG / WebP。头像不超过 2MB，背景不超过 8MB；图片通过带签名的专用地址读取，不开放静态目录。
        </Text>

        {error && <Alert color="red">{error}</Alert>}

        <Group align="flex-start" gap="lg" wrap="wrap">
          <Stack gap="xs" align="center">
            <Avatar
              size={96}
              radius="xl"
              src={me.avatarUrl ?? undefined}
              color="blue"
            >
              {initial}
            </Avatar>
            <Group gap="xs">
              <FileButton
                accept={ACCEPT}
                onChange={(file) => void upload("avatar", file)}
              >
                {(props) => (
                  <Button
                    {...props}
                    size="xs"
                    variant="light"
                    loading={busy === "avatar"}
                  >
                    更换头像
                  </Button>
                )}
              </FileButton>
              <Button
                size="xs"
                variant="subtle"
                color="red"
                disabled={!me.avatarUrl || busy === "avatar"}
                onClick={() => void remove("avatar")}
              >
                移除
              </Button>
            </Group>
          </Stack>

          <Stack gap="xs" style={{ flex: 1, minWidth: 260 }}>
            <Box
              h={140}
              style={{
                borderRadius: "var(--mantine-radius-md)",
                border: "1px solid var(--mantine-color-default-border)",
                backgroundImage: me.backgroundUrl
                  ? `url(${me.backgroundUrl})`
                  : undefined,
                backgroundSize: "cover",
                backgroundPosition: "center",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {!me.backgroundUrl && (
                <Text size="sm" c="dimmed">
                  尚未设置背景图
                </Text>
              )}
            </Box>
            <Group gap="xs">
              <FileButton
                accept={ACCEPT}
                onChange={(file) => void upload("background", file)}
              >
                {(props) => (
                  <Button
                    {...props}
                    size="xs"
                    variant="light"
                    loading={busy === "background"}
                  >
                    上传背景
                  </Button>
                )}
              </FileButton>
              <Button
                size="xs"
                variant="subtle"
                color="red"
                disabled={!me.backgroundUrl || busy === "background"}
                onClick={() => void remove("background")}
              >
                移除
              </Button>
            </Group>
          </Stack>
        </Group>
      </Stack>
    </Card>
  );
};
