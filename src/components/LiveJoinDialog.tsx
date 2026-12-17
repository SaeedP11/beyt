import { Button } from "primereact/button";
import { Dialog } from "primereact/dialog";
import { InputText } from "primereact/inputtext";
import { InputTextarea } from "primereact/inputtextarea";
import { Message } from "primereact/message";
import { type FormEvent, type ReactNode, useEffect, useId, useState } from "react";

import { api } from "../api";
import { liveTokenSource, normalizeLiveUrl, registerLiveRoom, roomOfToken } from "../backend/live";
import { t } from "../i18n";
import { useDialogMotion } from "../motion";

interface Props {
  visible: boolean;
  onHide: () => void;
  /** Opens the room in the player; rejects with a message to show here. */
  onJoin: (path: string) => Promise<void>;
}

/** Remembered so the next room on the same server only needs a token. */
const SERVER_SETTING = "liveServerUrl";

/** Joins a LiveKit room by name when the Beyt server signs tokens, or with a
 *  server address and an access token from the host. */
export function LiveJoinDialog({ visible, onHide, onJoin }: Props) {
  const motion = useDialogMotion();
  const ids = useId();
  const gateway = liveTokenSource();
  const [byName, setByName] = useState(!!gateway);
  const [room, setRoom] = useState("");
  const [url, setUrl] = useState("");
  const [token, setToken] = useState("");
  const [tried, setTried] = useState(false);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setTried(false);
    setError(null);
    setJoining(false);
    setByName(!!liveTokenSource());
    void api.appSettings().then((s) => {
      if (typeof s[SERVER_SETTING] === "string") setUrl((u) => u || (s[SERVER_SETTING] as string));
    });
  }, [visible]);

  const tokenRoom = token.trim() ? roomOfToken(token) : null;
  const urlOk = /^(wss?|https?):\/\/[^\s/]+|^[\w-]+(\.[\w-]+)+(:\d+)?(\/\S*)?$/i.test(url.trim());
  const problems = byName
    ? { room: room.trim() ? null : t("liveRoomNameHint") }
    : {
        url: urlOk ? null : t("liveUrlInvalid"),
        token: tokenRoom !== null ? null : t("liveTokenInvalid"),
      };
  const valid = Object.values(problems).every((p) => p === null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!valid || joining) return;
    setJoining(true);
    setError(null);
    try {
      let path: string;
      if (byName && gateway) {
        const name = room.trim();
        let grant: { url: string; token: string };
        try {
          grant = await gateway(name);
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          if (msg === "live-off") {
            setByName(false);
            throw new Error(t("liveOff"));
          }
          throw new Error(t("liveNoToken", { error: msg }));
        }
        path = registerLiveRoom({ url: grant.url, token: grant.token, title: name });
      } else {
        const server = normalizeLiveUrl(url);
        void api.setAppSetting(SERVER_SETTING, server);
        path = registerLiveRoom({ url: server, token: token.trim() });
      }
      await onJoin(path);
      setToken("");
      onHide();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setJoining(false);
    }
  };

  return (
    <Dialog
      header={t("liveJoinTitle")}
      visible={visible}
      onHide={() => !joining && onHide()}
      className="w-[min(30rem,95vw)]"
      dismissableMask={!joining}
      draggable={false}
      {...motion}
    >
      <form className="flex flex-col gap-4" onSubmit={(e) => void submit(e)} noValidate>
        <p className="m-0 text-sm leading-relaxed text-zinc-400">{t("liveJoinIntro")}</p>

        {byName ? (
          <Field id={`${ids}-room`} label={t("liveRoomName")} hint={t("liveRoomNameHint")} problem={tried ? problems.room : null}>
            <InputText
              id={`${ids}-room`}
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              autoFocus
              autoComplete="off"
              spellCheck={false}
              invalid={tried && !!problems.room}
              className="w-full"
              dir="auto"
            />
          </Field>
        ) : (
          <>
            <Field id={`${ids}-url`} label={t("liveServerUrl")} hint={t("liveServerUrlHint")} problem={tried ? problems.url : null}>
              <InputText
                id={`${ids}-url`}
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                autoFocus={!url}
                autoComplete="url"
                inputMode="url"
                spellCheck={false}
                placeholder="wss://"
                invalid={tried && !!problems.url}
                className="w-full"
                dir="ltr"
              />
            </Field>
            <Field
              id={`${ids}-token`}
              label={t("liveToken")}
              hint={tokenRoom ? t("liveTokenRoom", { room: tokenRoom }) : t("liveTokenHint")}
              problem={tried || token.trim() ? problems.token : null}
              ok={!!tokenRoom}
            >
              <InputTextarea
                id={`${ids}-token`}
                value={token}
                onChange={(e) => setToken(e.target.value)}
                autoFocus={!!url}
                rows={3}
                autoResize={false}
                spellCheck={false}
                invalid={(tried || !!token.trim()) && !!problems.token}
                className="w-full resize-none break-all font-mono text-xs"
                dir="ltr"
              />
            </Field>
          </>
        )}

        {gateway && (
          <button
            type="button"
            className="self-start text-sm text-accent hover:underline"
            onClick={() => {
              setByName((b) => !b);
              setTried(false);
              setError(null);
            }}
          >
            {byName ? t("liveUseToken") : t("liveUseRoom")}
          </button>
        )}

        {error && <Message severity="error" text={error} className="w-full justify-start" />}

        <div className="flex justify-end gap-2 border-t border-zinc-700/50 pt-3">
          <Button type="button" label={t("cancel")} text severity="secondary" disabled={joining} onClick={onHide} />
          <Button type="submit" icon="pi pi-sign-in" label={t("liveJoin")} loading={joining} />
        </div>
      </form>
    </Dialog>
  );
}

function Field({
  id,
  label,
  hint,
  problem,
  ok,
  children,
}: {
  id: string;
  label: string;
  hint: string;
  problem?: string | null;
  ok?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children}
      <small className={problem ? "text-red-400" : ok ? "text-emerald-400" : "text-zinc-500"} dir="auto">
        {ok && !problem && <i className="pi pi-check me-1 text-[0.7rem]" aria-hidden />}
        {problem ?? hint}
      </small>
    </div>
  );
}
