"use client";

import PublicQrWizard from "@/app/(app)/workspaces/[id]/qr/new/wizard";
import dynamic from "next/dynamic";
import { useState, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import { Barcode, CheckCircle2, Link2, QrCode, RotateCcw } from "lucide-react";
import type { Tier } from "@/lib/plan-copy";
import { useTabMotion } from "./use-tab-motion";
import styles from "@/app/home.module.css";

const BarcodeTool = dynamic(() => import("./home-barcode-tool"), { ssr: false, loading: () => <div className={styles.toolLoading} role="status">…</div> });
const SmartlinkTool = dynamic(() => import("./home-smartlink-tool"), { loading: () => <div className={styles.toolLoading} role="status">…</div> });

/** Public entry point: show the complete wizard while keeping guest safeguards. */
export function HomeQrCreator({ initialType, inline = false, tier, guestTrialLabel }: { tier?: Tier; initialType?: "url" | "pdf" | "links"; inline?: boolean; guestTrialLabel?: string }) {
  const t = useTranslations("HomeTools");
  const [active, setActive] = useState(0);
  // Both tools use the same draft slot. Only the latest one can offer a sign-in link.
  const [savedTool, setSavedTool] = useState<"qr" | "link" | null>(null);
  function promptFor(tool: "qr" | "link") {
    return {
      visible: savedTool === tool,
      setVisible: (show: boolean) => setSavedTool((current) => show ? tool : current === tool ? null : current),
    };
  }
  const motion = useTabMotion();
  const [visited, setVisited] = useState([true, false, false]);
  const tools = [{ label: t("qr"), icon: QrCode }, { label: t("smartlink"), icon: Link2 }, { label: t("barcode"), icon: Barcode }];
  function activate(index: number) {
    motion.moveTo(index);
    setActive(index);
    setVisited((current) => current[index] ? current : current.map((value, item) => value || item === index));
  }
  function changeTab(event: KeyboardEvent<HTMLButtonElement>, current: number) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? 0 : event.key === "End" ? tools.length - 1 : (current + (event.key === "ArrowRight" ? 1 : -1) + tools.length) % tools.length;
    activate(next);
    event.currentTarget.parentElement?.querySelector<HTMLButtonElement>(`[data-tool-tab="${next}"]`)?.focus();
  }
  const wizard = <PublicQrWizard key={initialType ?? "all"} workspaceId="" tier={tier} publicMode signedIn={tier !== undefined} initialType={initialType} inlinePublic={inline} signInPrompt={promptFor("qr")} guestTrialLabel={guestTrialLabel} />;
  if (!inline) return <section id="tao-qr" aria-labelledby="home-qr-heading" className="overflow-hidden rounded-3xl border bg-card shadow-xl">{wizard}</section>;
  return (
    <div {...motion.root} className={styles.creator} data-active-tool={active} data-markdown-exclude>
      <div className={styles.toolBar}>
        <span className={styles.toolNote}>{active === 1 ? t("smartlinkPledge") : t("freePledge")}</span>
        <div role="tablist" aria-label={t("toolTabs")} className={styles.quickStart}>
          {tools.map((tool, index) => <button key={tool.label} id={`home-tool-tab-${index}`} data-tool-tab={index} type="button" role="tab" aria-selected={active === index} aria-controls={`home-tool-panel-${index}`} tabIndex={active === index ? 0 : -1} onClick={() => activate(index)} onKeyDown={(event) => changeTab(event, index)} className={styles.quickLink}><tool.icon size={18} aria-hidden="true" />{tool.label}{active === index && <span {...motion.indicator} />}</button>)}
        </div>
        <span className={styles.toolNote}><CheckCircle2 size={16} aria-hidden="true" />{t("draft")}<RotateCcw size={15} aria-hidden="true" /></span>
      </div>
      <section id="tao-qr" aria-labelledby="home-qr-heading" className="public-qr-surface">
        <div role="tabpanel" id="home-tool-panel-0" aria-labelledby="home-tool-tab-0" hidden={active !== 0}>{wizard}</div>
        <div role="tabpanel" id="home-tool-panel-1" aria-labelledby="home-tool-tab-1" hidden={active !== 1}>{visited[1] && <SmartlinkTool signInPrompt={promptFor("link")} signedIn={tier !== undefined} />}</div>
        <div role="tabpanel" id="home-tool-panel-2" aria-labelledby="home-tool-tab-2" hidden={active !== 2}>{visited[2] && <BarcodeTool />}</div>
      </section>
    </div>
  );
}
