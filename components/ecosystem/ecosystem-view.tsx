"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Brand } from "@/components/ui/brand";
import { StatusBadge } from "@/components/ui/status-badge";
import { WorkspaceGlyph } from "@/components/ui/workspace-glyph";
import { EcosystemFlowVisual, ModuleIcon, TechBrandMark } from "@/components/ecosystem/module-icons";
import type { EcosystemSnapshot, TechCategory, VarkModuleId, VarkModuleItem } from "@/lib/ecosystem/catalog";

const techCategories: TechCategory[] = ["Base y datos", "Inteligencia y voz", "Pagos y continuidad"];

export function EcosystemView({ snapshot }: { snapshot: EcosystemSnapshot }) {
  const [selectedId, setSelectedId] = useState<VarkModuleId | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);

  const moduleMap = useMemo(
    () => new Map<VarkModuleId, VarkModuleItem>(snapshot.modules.map(item => [item.id, item])),
    [snapshot.modules],
  );
  const selected = selectedId ? moduleMap.get(selectedId) ?? null : null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (selected) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [selected]);

  function openModule(id: VarkModuleId, trigger?: HTMLButtonElement | null) {
    if (trigger) lastTriggerRef.current = trigger;
    setSelectedId(id);
  }

  function closeModal() {
    setSelectedId(null);
    const trigger = lastTriggerRef.current;
    if (trigger) {
      window.requestAnimationFrame(() => trigger.focus());
    }
  }

  return (
    <div className="space-y-8 sm:space-y-10">
      <section className="vark-eco-hero rounded-panel border border-line bg-petrol p-5 text-petrol-ink sm:p-8" aria-labelledby="eco-hero-title">
        <div className="grid items-center gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.85fr)] lg:gap-10">
          <div className="space-y-4">
            <Brand inverse />
            <div className="space-y-2.5">
              <h1 id="eco-hero-title" className="font-display text-3xl leading-[1.08] tracking-tight sm:text-4xl lg:text-[2.65rem]">
                Un ecosistema diseñado para tu negocio
              </h1>
              <p className="max-w-[60ch] text-sm leading-relaxed text-on-dark sm:text-base">
                VARK reúne en una sola herramienta tus clientes, adeudos, acuerdos, cobros CoDi y verificación de pagos.
                Cada módulo trabaja conectado para que puedas operar por voz o por escrito sin perder el control de tu dinero.
              </p>
            </div>
            <dl className="grid grid-cols-2 gap-3 border-t border-on-dark/20 pt-4 sm:flex sm:flex-wrap sm:gap-6">
              <div>
                <dt className="text-xs text-on-dark">Módulos integrados</dt>
                <dd className="mt-0.5 text-lg font-semibold tabular-nums text-mint">{snapshot.modules.length}</dd>
              </div>
              <div>
                <dt className="text-xs text-on-dark">Tecnologías auditadas</dt>
                <dd className="mt-0.5 text-lg font-semibold tabular-nums text-mint">{snapshot.technologies.length}</dd>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <dt className="text-xs text-on-dark">Negocio activo</dt>
                <dd className="mt-0.5 truncate text-sm font-semibold text-petrol-ink">{snapshot.businessName}</dd>
              </div>
            </dl>
          </div>
          <div className="flex justify-center lg:justify-end">
            <EcosystemFlowVisual />
          </div>
        </div>
      </section>

      <section aria-labelledby="eco-modules-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
          <div>
            <h2 id="eco-modules-heading" className="text-xl font-semibold tracking-tight sm:text-2xl">
              Módulos de VARK
            </h2>
            <p className="mt-1 text-sm text-muted">
              Pulsa cualquier módulo para conocer qué problema resuelve, qué puede hacer y cómo se conecta con el resto del sistema.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {snapshot.modules.map(item => (
            <article
              key={item.id}
              className="vark-eco-card flex flex-col justify-between rounded-panel border border-line bg-paper p-4 sm:p-5"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <span className="grid size-10 shrink-0 place-items-center rounded-control bg-mist text-action">
                    <ModuleIcon id={item.id} />
                  </span>
                  <StatusBadge tone={item.statusTone}>{item.statusLabel}</StatusBadge>
                </div>

                <div>
                  <h3 className="text-base font-semibold tracking-tight text-ink">{item.name}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{item.summary}</p>
                </div>

                <ul className="space-y-1.5 border-t border-line pt-3 text-xs leading-relaxed text-muted">
                  {item.features.map(feature => (
                    <li key={feature} className="flex items-start gap-2">
                      <span aria-hidden="true" className="mt-1.5 size-1.5 shrink-0 rounded-full bg-action" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                <button
                  type="button"
                  onClick={event => openModule(item.id, event.currentTarget)}
                  className="ui-button ui-button-xs ui-button-xs-secondary"
                >
                  Conocer más
                </button>
                {item.href && (
                  <Link href={item.href} className="ui-button ui-button-xs ui-button-xs-ghost">
                    Abrir <WorkspaceGlyph name="flecha" />
                  </Link>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="eco-tech-heading" className="space-y-5">
        <div className="border-b border-line pb-3">
          <h2 id="eco-tech-heading" className="text-xl font-semibold tracking-tight sm:text-2xl">
            Construido con tecnología de confianza
          </h2>
          <p className="mt-1 max-w-[68ch] text-sm text-muted">
            Proveedores e infraestructura reales que sostienen la operación de VARK. Cada estado refleja la configuración vigente en este entorno.
          </p>
        </div>

        <div className="space-y-6">
          {techCategories.map(category => {
            const items = snapshot.technologies.filter(tech => tech.category === category);
            return (
              <div key={category} className="space-y-3">
                <h3 className="text-sm font-semibold text-muted">{category}</h3>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map(tech => (
                    <div
                      key={tech.id}
                      className="vark-eco-tech flex flex-col justify-between gap-3 rounded-panel border border-line bg-paper p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="grid size-10 shrink-0 place-items-center rounded-control border border-line bg-subtle text-action">
                            <TechBrandMark id={tech.id} />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-ink">{tech.name}</p>
                            <p className="text-xs text-muted">{tech.role}</p>
                          </div>
                        </div>
                        <StatusBadge tone={tech.statusTone}>{tech.statusLabel}</StatusBadge>
                      </div>
                      <p className="text-xs leading-relaxed text-muted">{tech.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <dialog
        ref={dialogRef}
        aria-labelledby={selected ? "eco-modal-title" : undefined}
        onCancel={event => {
          event.preventDefault();
          closeModal();
        }}
        onClick={event => {
          if (event.target === dialogRef.current) closeModal();
        }}
        className="vark-dialog vark-eco-dialog fixed inset-0 m-auto max-h-[min(90dvh,46rem)] w-[min(92vw,40rem)] overflow-hidden rounded-panel border border-line bg-paper p-0 text-ink shadow-float backdrop:bg-black/60"
      >
        {selected && (
          <div className="flex max-h-[min(90dvh,46rem)] flex-col">
            <header className="flex shrink-0 items-start justify-between gap-4 border-b border-line bg-subtle px-5 py-4 sm:px-6">
              <div className="flex min-w-0 items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-control bg-mist text-action">
                  <ModuleIcon id={selected.id} className="size-6" />
                </span>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 id="eco-modal-title" className="text-lg font-semibold tracking-tight text-ink sm:text-xl">
                      {selected.name}
                    </h2>
                    <StatusBadge tone={selected.statusTone}>{selected.statusLabel}</StatusBadge>
                  </div>
                  <p className="text-xs text-muted">Módulo propio de VARK · {selected.tagline}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Cerrar ficha del módulo"
                className="ui-button ui-button-xs ui-button-xs-ghost shrink-0"
              >
                Cerrar
              </button>
            </header>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-ink">Qué es</h3>
                <p className="text-sm leading-relaxed text-muted">{selected.detail.whatItIs}</p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-semibold text-ink">Qué problema resuelve</h3>
                <p className="text-sm leading-relaxed text-muted">{selected.detail.problemSolved}</p>
              </section>

              <section className="space-y-2">
                <h3 className="text-sm font-semibold text-ink">Qué puede hacer</h3>
                <ul className="space-y-2 text-sm leading-relaxed text-muted">
                  {selected.detail.capabilities.map(capability => (
                    <li key={capability} className="flex items-start gap-2.5">
                      <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-action" />
                      <span>{capability}</span>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="space-y-2.5 border-t border-line pt-4">
                <h3 className="text-sm font-semibold text-ink">Cómo se conecta con el ecosistema</h3>
                <ul className="space-y-2">
                  {selected.detail.connections.map(connection => {
                    const target = moduleMap.get(connection.id);
                    if (!target) return null;
                    return (
                      <li key={connection.id} className="flex flex-col gap-1 rounded-control border border-line bg-canvas p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-ink">{target.name}</p>
                          <p className="text-xs leading-relaxed text-muted">{connection.note}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => openModule(target.id)}
                          className="ui-button ui-button-xs ui-button-xs-ghost w-fit shrink-0"
                        >
                          Ver ficha
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            </div>

            <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line bg-paper px-5 py-3.5 sm:px-6">
              <button type="button" onClick={closeModal} className="ui-button ui-button-secondary">
                Cerrar
              </button>
              {selected.href && (
                <Link href={selected.href} onClick={closeModal} className="ui-button ui-button-primary">
                  {selected.hrefLabel ?? "Ir al módulo"} <WorkspaceGlyph name="flecha" />
                </Link>
              )}
            </footer>
          </div>
        )}
      </dialog>
    </div>
  );
}
