"use client";

import { createContext, useContext } from "react";

// True while a CustomForm's action is running, so SubmitButton inside it can show "Saving…".
// (CustomForm runs its action itself instead of through <form action>, see CustomForm.jsx.)
export const FormPendingContext = createContext(false);

export const useFormPending = () => useContext(FormPendingContext);
