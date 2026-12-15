import {
  memo,
  useEffect,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from "react";
import { X, Stethoscope, Baby, Smile } from "lucide-react";

const reduced = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Reveal short phrases without changing line layout or hiding text from screen readers.
export const ReplyText = memo(function ReplyText({ text }: { text: string }) {
  const parts = text.match(/(?:\S+\s*){1,3}/g) ?? [text];
  return (
    <span className="replyCopy">
      {parts.map((part, i) => (
        <span key={i} style={{ animationDelay: Math.min(i, 9) * 32 + "ms" }}>
          {part}
        </span>
      ))}
    </span>
  );
});
export function Progress({ steps }: { steps: string[] }) {
  const current = steps.at(-1) ?? "Sending your request…";
  return (
    <div className="activity" role="status" aria-live="polite">
      <span className="typing" aria-hidden>
        <span />
        <span />
        <span />
      </span>
      <div key={current}>{current}</div>
    </div>
  );
}

export function DoctorIcon({ id }: { id: string }) {
  const Icon = id === "nadia" ? Stethoscope : id === "amna" ? Baby : Smile;
  return (
    <span className={"doctorIcon " + id} aria-hidden>
      <Icon />
    </span>
  );
}

export function Drawer({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  function close() {
    const el = ref.current;
    if (!el || reduced()) {
      onClose();
      return;
    }
    if (el.dataset.closing) return;
    el.dataset.closing = "true";
    Promise.allSettled(el.getAnimations().map((a) => a.finished)).then(onClose);
  }
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className="drawer"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="drawerBody">
        <div className="row">
          <h2>{title}</h2>
          <button className="close" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

// Keep list items in normal document flow. On an update, move each survivor
// from its old screen position and animate an inert copy of any outgoing row.
type Saved = { top: number; stamp: string; copy: HTMLElement; box: DOMRect };
export function useListMotion<T extends HTMLElement>(signature: string) {
  const ref = useRef<T>(null);
  const previous = useRef<Map<string, Saved>>(new Map());
  useLayoutEffect(() => {
    const list = ref.current;
    if (!list) return;
    const old = previous.current,
      next = new Map<string, Saved>();
    const items = Array.from(
      list.querySelectorAll<HTMLElement>(":scope > [data-record]"),
    );
    const motion = !reduced();
    const top = list.getBoundingClientRect().top;
    const positions = items.map((node) => node.getBoundingClientRect());
    items.forEach((node, i) => {
      const id = node.dataset.record!,
        stamp = node.dataset.stamp ?? "",
        box = positions[i];
      const saved = old.get(id);
      const copy = node.cloneNode(true) as HTMLElement;
      next.set(id, { top: box.top - top, box, stamp, copy });
      if (!motion) return;
      const y = saved ? saved.top - (box.top - top) : 15;
      if (!saved || y || stamp !== saved.stamp) {
        const frames = [
          { opacity: saved ? 1 : 0, transform: "translate3d(0," + y + "px,0)" },
          { opacity: 1, transform: "translate3d(0,0,0)" },
        ];
        node.animate(frames, {
          duration: 360,
          delay: old.size ? 0 : Math.min(i, 6) * 46,
          fill: "backwards",
          easing: "cubic-bezier(.2,.85,.25,1)",
        });
        if (old.size && (!saved || stamp !== saved.stamp)) {
          node.classList.remove("justUpdated");
          requestAnimationFrame(() => node.classList.add("justUpdated"));
        }
      }
    });
    if (motion)
      for (const [id, { copy, box }] of old) {
        if (next.has(id) || !box.width) continue;
        copy.inert = true;
        copy.setAttribute("aria-hidden", "true");
        Object.assign(copy.style, {
          position: "fixed",
          pointerEvents: "none",
          margin: "0",
          left: box.left + "px",
          top: box.top + "px",
          width: box.width + "px",
          height: box.height + "px",
          zIndex: "5",
          background: "var(--paper)",
          transformOrigin: "top",
        });
        if (copy.tagName === "TR" && window.innerWidth > 900)
          copy.style.display = "table";
        document.body.append(copy);
        const exit = copy.animate(
          [
            { opacity: 0.9, transform: "scaleY(1)" },
            { opacity: 0, transform: "scaleY(.25) translateY(-12px)" },
          ],
          { duration: 195, easing: "ease-out" },
        );
        exit.onfinish = exit.oncancel = () => copy.remove();
      }
    previous.current = next;
  }, [signature]);
  return ref;
}
export function usePointerGlow<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reduced() || !matchMedia("(pointer:fine)").matches) return;
    function point(e: PointerEvent) {
      const target = (e.target as HTMLElement).closest("button");
      if (!target) return;
      const rect = target.getBoundingClientRect();
      target.style.setProperty("--x", e.clientX - rect.left + "px");
      target.style.setProperty("--y", e.clientY - rect.top + "px");
    }
    el.addEventListener("pointermove", point);
    return () => el.removeEventListener("pointermove", point);
  }, []);
  return ref;
}
