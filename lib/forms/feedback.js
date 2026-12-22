"use client";

import { useEffect,useTransition } from "react";
import { formatHints,requiredError } from "./fields";

let sequence=0;

function target(control) {
  if (control.type==="radio") return control.closest("fieldset") || control;
  return control.closest("label") || control.labels?.[0] || control;
}

function findError(control) {
  const host=target(control);
  return host.matches("fieldset")?host.querySelector(":scope > [data-form-error]"):
    host.nextElementSibling?.matches("[data-form-error]")?host.nextElementSibling:null;
}

function setError(control,message) {
  let note=findError(control);
  if (!note) {
    note=document.createElement("small");
    note.id="form-error-"+(++sequence);
    note.className="field-error";
    note.dataset.formError="";
    note.setAttribute("role","alert");
    const host=target(control);
    if (host.matches("fieldset")) host.append(note);
    else host.after(note);
  }
  note.textContent=message;
  control.setAttribute("aria-invalid","true");
  const ids=new Set((control.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean));
  ids.add(note.id);
  control.setAttribute("aria-describedby",[...ids].join(" "));
}

function clearError(control) {
  const note=findError(control);
  if (!note) return;
  const group=control.type==="radio"?Array.from(target(control).querySelectorAll('input[type="radio"]'))
    .filter(candidate=>candidate.name===control.name):[control];
  for (const field of group) {
    const ids=(field.getAttribute("aria-describedby") || "").split(/\s+/).filter(id=>id && id!==note.id);
    if (ids.length) field.setAttribute("aria-describedby",ids.join(" "));
    else field.removeAttribute("aria-describedby");
    field.removeAttribute("aria-invalid");
  }
  note.remove();
}

export function focusError(control) {
  requestAnimationFrame(()=>{
    if (!control?.isConnected) return;
    control.focus?.({preventScroll:true});
    control.scrollIntoView({block:"center"});
  });
}

export function showFormErrors(form,errors) {
  const controls=Array.from(form.querySelectorAll("input:not([type=hidden]),select,textarea"));
  let first;
  for (const [name,message] of Object.entries(errors)) {
    const control=controls.find(candidate=>candidate.name===name);
    const slot=form.querySelector('[data-error-slot="'+CSS.escape(name)+'"]');
    if (control) {
      const details=control.closest("details");
      if (details) details.open=true;
      setError(control,message);
      if (!first || (first.compareDocumentPosition(control)&Node.DOCUMENT_POSITION_PRECEDING)) first=control;
    } else if (slot) {
      slot.textContent=message;
      first ||= slot;
    }
  }
  focusError(first);
}

function validityError(control) {
  const v=control.validity;
  if (v.valueMissing) {
    if (control.type==="checkbox") return "Նշեք այս վանդակը՝ շարունակելու համար։";
    if (control.type==="radio" || control.tagName==="SELECT") return "Ընտրեք տարբերակ։";
    return requiredError;
  }
  if (v.typeMismatch) return control.type==="email"?"Մուտքագրեք վավեր էլ․ հասցե։":"Մուտքագրեք վավեր հղում։";
  if (v.tooShort) return "Մուտքագրեք առնվազն "+control.minLength+" նիշ։";
  if (v.tooLong) return "Օգտագործեք մինչև "+control.maxLength+" նիշ։";
  if (v.rangeUnderflow) return "Թիվը պետք է լինի առնվազն "+control.min+"։";
  if (v.rangeOverflow) return "Թիվը չպետք է գերազանցի "+control.max+"։";
  if (v.badInput || v.stepMismatch) return "Մուտքագրեք թույլատրելի արժեք։";
  if (v.patternMismatch && formatHints[control.name]) return formatHints[control.name];
  return "Ստուգեք դաշտի ձևաչափը։";
}

export function FormFeedback() {
  useEffect(()=>{
    let first;
    function invalid(event) {
      const control=event.target;
      if (!control.form || !control.validity) return;
      event.preventDefault();
      setError(control,validityError(control));
      if (!first) {
        first=control;
        requestAnimationFrame(()=>{focusError(first);first=null;});
      }
    }
    function input(event) {if (event.target.form) clearError(event.target);}
    document.addEventListener("invalid",invalid,true);
    document.addEventListener("input",input,true);
    document.addEventListener("change",input,true);
    return ()=>{
      document.removeEventListener("invalid",invalid,true);
      document.removeEventListener("input",input,true);
      document.removeEventListener("change",input,true);
    };
  },[]);
  return null;
}

export function clearFormErrors(form) {
  form.querySelectorAll("[data-error-slot],[data-action-notice]").forEach(slot=>{slot.textContent="";});
  form.querySelectorAll("input,select,textarea").forEach(clearError);
}

export function ActionForm({action,onResult,children,...props}) {
  const [pending,startTransition]=useTransition();
  function submit(event) {
    event.preventDefault();
    if (pending) return;
    const form=event.currentTarget;
    const data=new FormData(form,event.nativeEvent.submitter);
    clearFormErrors(form);
    startTransition(async()=>{
      const result=await action(data);
      onResult?.(result);
      if (result?.errors || result?.message) form.dispatchEvent(new Event("siteon-form-error"));
      if (result?.errors) showFormErrors(form,result.errors);
      if (result?.message) {
        const notice=form.querySelector("[data-action-notice]");
        notice.textContent=result.message;
        focusError(notice);
      }
    });
  }
  return <form {...props} action={action} onSubmit={submit} aria-busy={pending}>
    {children}<small data-action-notice className="field-error" role="alert" tabIndex={-1}/>
  </form>;
}
