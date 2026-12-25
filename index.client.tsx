import type { RpcOutput } from "@getpaseo/plugin";
import {
  type PluginClientContribution,
  type PluginComposerPillItemProps,
  type PluginComposerPillPopoverProps,
  useRpc,
  useWorkspace,
} from "@getpaseo/plugin/client";
import { ComposerPill, Icon } from "@getpaseo/plugin/client/ui";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { provideVersions } from "./client/provider";
import { countsRpc, updateRpc, versionRpc } from "./shared/rpc";

const fields = [
  ["efforts", "Layers", "Active efforts"],
  ["worktrees", "GitBranch", "AWF worktrees"],
  ["topics", "BookOpen", "Topics"],
  ["pending", "FileClock", "Pending ADRs"],
] as const;
const row = { flexDirection: "row", alignItems: "center", gap: 10 } as const;

type DetailsProps = PluginComposerPillPopoverProps & {
  projectId: string;
  onVersion: (version: string | null) => void;
};
function Details(props: DetailsProps) {
  const [revision, setRevision] = useState(0);
  return <Snapshot key={revision} {...props} refresh={() => setRevision((n) => n + 1)} />;
}

function Snapshot({ theme, layout, projectId, onVersion, refresh }: DetailsProps & { refresh: () => void }) {
  const c = theme.colors;
  const load = useRpc(countsRpc);
  const checkUpdate = useRpc(updateRpc);
  const [status, setStatus] = useState<RpcOutput<typeof countsRpc> | "error" | null>(null);
  const [release, setRelease] = useState("Looking for updates…");
  useEffect(() => {
    let active = true;
    setStatus(null);
    setRelease("Looking for updates…");
    void load({ projectId }).then(
      (data) => {
        if (!active) return;
        onVersion(data?.version ?? null);
        if (!data) {
          setStatus("error");
          return;
        }
        setStatus(data);
        void checkUpdate({ version: data.version }).then(
          (version) => {
            if (active) setRelease(version ? `Update available · ${version}` : "Up to date");
          },
          () => {
            if (active) setRelease("Update information unavailable");
          },
        );
      },
      () => {
        if (active) {
          onVersion("?");
          setStatus("error");
        }
      },
    );
    return () => {
      active = false;
    };
  }, [projectId, load, checkUpdate, onVersion]);

  const counts = status === "error" ? null : status;
  return (
    <View style={{ width: layout.compact ? "100%" : 290, padding: 16, gap: 14 }}>
      <View style={row}>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ color: c.foreground, fontSize: 16, fontWeight: "600" }}>
            {counts ? `AWF ${counts.version}` : "AWF"}
          </Text>
          <Text style={{ color: status === "error" ? c.statusDanger : c.foregroundMuted, fontSize: 13 }}>
            {status === "error"
              ? "Couldn’t read this project’s AWF status."
              : counts
                ? release
                : "Reading project…"}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Refresh AWF status"
          disabled={!status}
          onPress={refresh}
          style={({ pressed }) => ({
            padding: 10,
            borderRadius: 10,
            backgroundColor: pressed ? c.surface2 : c.surface1,
          })}
        >
          <Icon name="RefreshCw" size={16} color={c.foreground} />
        </Pressable>
      </View>
      {counts && (
        <View style={{ borderTopWidth: 1, borderTopColor: c.border, paddingTop: 12, gap: 13 }}>
          {fields.map(([id, icon, label]) => (
            <View key={id} style={row}>
              <Icon name={icon} color={c.foregroundMuted} size={16} />
              <Text style={{ flex: 1, fontSize: 14, color: c.foreground }}>{label}</Text>
              <Text
                style={{
                  fontWeight: "600",
                  fontVariant: ["tabular-nums"],
                  fontSize: counts[id] === null ? 12 : 14,
                  color: counts[id] === null ? c.foregroundMuted : c.foreground,
                }}
              >
                {counts[id] ?? "Unavailable"}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

function Badge({
  projectId,
  openPopover,
}: {
  projectId: string;
  openPopover: PluginComposerPillItemProps["openPopover"];
}) {
  const read = useRpc(versionRpc);
  const [version, setVersion] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void read({ projectId }).then(
      (value) => {
        if (active) setVersion(value);
      },
      () => {
        if (active) setVersion("?");
      },
    );
    return () => {
      active = false;
    };
  }, [projectId, read]);
  if (!version) return null;
  return (
    <ComposerPill
      icon="Workflow"
      label={`AWF ${version}`}
      title="AWF project status"
      onPress={() => openPopover((props) => <Details {...props} projectId={projectId} onVersion={setVersion} />)}
    />
  );
}
function ProjectStatus({ workspaceId, openPopover }: PluginComposerPillItemProps) {
  const id = useWorkspace(workspaceId, (workspace) => workspace.projectId);
  return id ? <Badge key={id} projectId={id} openPopover={openPopover} /> : null;
}
const contribute: PluginClientContribution = (client) => {
  const removePill = client.addComposerPillItem({
    id: "status",
    title: "AWF project status",
    Component: ProjectStatus,
  });
  const stop = provideVersions(client);
  return () => {
    stop();
    return removePill();
  };
};
export default contribute;
