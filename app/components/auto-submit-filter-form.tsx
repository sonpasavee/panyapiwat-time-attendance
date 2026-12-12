"use client";

import type { FormHTMLAttributes, ReactNode } from "react";

type AutoSubmitFilterFormProps = FormHTMLAttributes<HTMLFormElement> & {
  children: ReactNode;
};

export default function AutoSubmitFilterForm({ children, ...props }: AutoSubmitFilterFormProps) {
  return (
    <form
      {...props}
      onChange={(event) => {
        props.onChange?.(event);
        if (event.target instanceof HTMLSelectElement) {
          event.currentTarget.requestSubmit();
        }
      }}
    >
      {children}
    </form>
  );
}
