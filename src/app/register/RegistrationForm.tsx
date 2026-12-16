"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { MAX_CV_MB, SCRIPT_URL, UNIVERSITIES, YEARS } from "@/content/registration";

const steps = ["I · Team", "II · Pharaoh", "III · Scribes"];
const backgrounds = ["Horus.jpg", "ra.jpg", "thoth.jpg"];

function Person({ index }: { index: number }) {
  const [other, setOther] = useState(false);
  const [fileError, setFileError] = useState("");
  const [hasFile, setHasFile] = useState(false);
  const upload = useRef<HTMLInputElement>(null);
  const prefix = index + "-";
  return (
    <fieldset>
      <legend className={index === 0 ? "sr-only" : undefined}>{index === 0 ? "Pharaoh" : "Scribe " + index}</legend>
      <label>Full name
        <input name={prefix + "full_name"} required maxLength={100} pattern="[A-Za-z .]*[A-Za-z][A-Za-z .]*" title="Use letters, spaces and dots only." />
      </label>
      <label>Email address
        <input name={prefix + "email"} type="email" required maxLength={150} placeholder="name@gmail.com"
          pattern={String.raw`[a-zA-Z0-9._%+\-]+@[Gg][Mm][Aa][Ii][Ll]\.[Cc][Oo][Mm]`} title="Enter an address ending in @gmail.com." />
      </label>
      <label>Phone number
        <input name={prefix + "phone"} type="tel" required inputMode="numeric" maxLength={10} pattern="[0-9]{10}"
          title="Enter exactly 10 digits." placeholder="0771234567" />
      </label>
      <label>University / institution
        <select required name={prefix + "university"} onChange={e => setOther(e.target.value === "Other")}>
          <option value="">Select</option>
          {UNIVERSITIES.map(name => <option key={name}>{name}</option>)}
        </select>
      </label>
      {other && <label>Enter your institution<input name={prefix + "university_other"} required pattern=".*\S.*" maxLength={150} /></label>}
      <label>Student ID number<input name={prefix + "student_id"} required pattern=".*\S.*" maxLength={50} /></label>
      <label>Year of study
        <select name={prefix + "year"} required>
          <option value="">Select</option>
          {YEARS.map((year, i) => <option key={year} value={i + 1}>{year}</option>)}
        </select>
      </label>
      <div className="col-span-full min-w-0">
        <label htmlFor={prefix + "cv"}>CV (optional, PDF up to {MAX_CV_MB} MB)</label>
        <p id={prefix + "cv-info"} className="mt-1 text-sm text-secondary">
          If you upload your CV, you agree that we may share it with industry partners for potential internships and job opportunities.
        </p>
        <input ref={upload} id={prefix + "cv"} aria-describedby={prefix + "cv-info"}
          type="file" name={prefix + "cv"} accept="application/pdf,.pdf" onChange={e => {
          const file = e.target.files?.[0];
          setHasFile(Boolean(file));
          let message = "";
          if (file && (!file.size || !/\.pdf$/i.test(file.name) || (file.type && file.type !== "application/pdf"))) {
            message = "Choose a non-empty PDF file.";
          } else if (file && file.size > MAX_CV_MB * 1024 * 1024) {
            message = "This file is larger than " + MAX_CV_MB + " MB.";
          }
          e.target.setCustomValidity(message);
          setFileError(message);
        }} />
        {fileError && <span className="error block" role="alert">{fileError}</span>}
        {hasFile && (
          <button type="button" className="remove-cv" onClick={() => {
            const input = upload.current;
            if (!input) return;
            input.value = "";
            input.setCustomValidity("");
            setHasFile(false);
            setFileError("");
            input.focus();
          }}>Remove CV</button>
        )}
      </div>
    </fieldset>
  );
}

async function readCV(file: FormDataEntryValue | null) {
  if (!(file instanceof File) || !file.size) return null;
  const encoded = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
  return { name: file.name, type: "application/pdf", data: encoded };
}

async function readPerson(data: FormData, index: number) {
  const value = (key: string) => String(data.get(index + "-" + key) ?? "").trim();
  return {
    full_name: value("full_name"),
    email: value("email"),
    phone: value("phone"),
    university: value("university") === "Other" ? value("university_other") : value("university"),
    student_id: value("student_id"),
    year: value("year"),
    cv: await readCV(data.get(index + "-cv")),
  };
}

const subscribe = () => () => {};

export default function RegistrationForm() {
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const [step, setStep] = useState(0);
  const [size, setSize] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const started = useRef(0);
  const panel = useRef<HTMLDivElement>(null);
  const confirmation = step === 3;
  const scene = Math.min(step, 2);

  useEffect(() => {
    started.current = Date.now();
  }, []);

  function goTo(next: number) {
    setError("");
    setStep(next);
    requestAnimationFrame(() => {
      const target = panel.current?.querySelector<HTMLElement>("section:not([hidden]) h2, .success h2, .code-box input");
      target?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const invalid = form.querySelector<HTMLInputElement | HTMLSelectElement>("section:not([hidden]) :is(input, select):invalid");
    if (invalid) {
      invalid.reportValidity();
      return;
    }
    if (step < 2) return goTo(step + 1);
    const data = new FormData(form);
    setBusy(true);
    setError("");
    try {
      const [leader, ...members] = await Promise.all(Array.from({ length: size }, (_, i) => readPerson(data, i)));
      const payload = {
        website: data.get("website"),
        elapsed_ms: Date.now() - started.current,
        team_name: String(data.get("team_name")).trim(),
        team_size: size,
        leader,
        members,
        code: confirmation ? data.get("code") : undefined,
      };
      const response = await fetch(SCRIPT_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(120000),
      });
      if (!response.ok) throw new Error("Registration service unavailable");
      const result = await response.json();
      if (result.ok === true) {
        goTo(result.needsCode ? 3 : 4);
      } else {
        setError(typeof result.error === "string" && result.error || "Registration failed. Please try again.");
      }
    } catch {
      setError("We couldn’t confirm your registration. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div ref={panel}>
      <div className="backdrop" aria-hidden>
        {backgrounds.map((file, i) => (
          <Image key={file} src={"/registration/" + file} alt="" fill unoptimized className={scene === i ? "on" : ""} />
        ))}
      </div>
      {step === 4 ? (
        <div className="success" role="status">
          <h2 tabIndex={-1}>Your names are written in the Hall of Records</h2>
          <p>The gods have heard your team. Go forth and prove your wisdom.</p>
          <p className="blessing">“May Ra light your path and Ma’at guide your hand.”</p>
        </div>
      ) : (
        <>
          <div className="steps">
            {steps.map((label, i) => (
              <span key={label} aria-current={scene === i ? "step" : undefined}
                className={"step-dot " + (scene === i ? "active" : scene > i ? "done" : "")}>{label}</span>
            ))}
          </div>
          <div className="panel" aria-busy={busy}>
            <div className="panel-bg" aria-hidden>
              {steps.map((label, i) => (
                <Image key={label} src={"/registration/letter" + (i + 1) + ".jpg"} alt="" fill unoptimized className={scene === i ? "on" : ""} />
              ))}
            </div>
            <form method="post" noValidate onSubmit={submit} inert={!ready}>
              <noscript>Enable JavaScript to register your team.</noscript>
              <section hidden={step !== 0}>
                <h2 className="step-title" tabIndex={-1}>Team Details</h2>
                <p className="step-sub">Under the eye of Horus</p>
                <div className="cartouche">
                  <label>Team name<input name="team_name" required pattern=".*\S.*" maxLength={100} /></label>
                  <label>Team size
                    <select name="team_size" required onChange={e => setSize(Number(e.target.value))}>
                      <option value="">Select</option>
                      <option value="3">3 members</option>
                      <option value="4">4 members</option>
                    </select>
                  </label>
                </div>
              </section>
              <section hidden={step !== 1}>
                <h2 className="step-title" tabIndex={-1}>Pharaoh</h2>
                <p className="step-sub">Team leader, under the light of Ra</p>
                <Person index={0} />
              </section>
              <section hidden={step !== 2} inert={busy}>
                <h2 className="step-title" tabIndex={-1}>Scribes</h2>
                <p className="step-sub">Team members, recorded by Thoth</p>
                <p className="hint">Summon {size - 1} more scribes to complete your team.</p>
                {Array.from({ length: Math.max(0, size - 1) }, (_, i) => <Person key={i} index={i + 1} />)}
              </section>
              <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] opacity-0" />
              {confirmation && (
                <section className="code-box">
                  <label>We sent a 6-digit code to the Pharaoh’s Gmail. Enter it below to confirm the registration.
                    <input name="code" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} placeholder="000000" autoComplete="one-time-code" readOnly={busy} />
                  </label>
                </section>
              )}
              {error && <div className="error" role="alert">{error}</div>}
              <div className="nav">
                {step > 0 && <button type="button" className="btn-back" disabled={busy} onClick={() => goTo(step - 1)}>Back</button>}
                <button type="submit" disabled={!ready || busy}>
                  {busy ? "The gods are reviewing…" : ["Next · Pharaoh", "Next · Scribes", "Offer Your Names to Ra", "Confirm with the code"][step]}
                </button>
              </div>
              {step === 2 && <p className="hint privacy">We use registration details to run GenZipher 2.0 and contact your team. We only share your CV with industry partners if you choose to upload it.</p>}
            </form>
          </div>
        </>
      )}
    </div>
  );
}
