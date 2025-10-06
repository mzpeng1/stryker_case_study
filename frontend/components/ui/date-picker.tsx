"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

interface DatePickerProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  value?: string
  onChange?: (value: string) => void
  label?: string
}

export const DatePicker = React.forwardRef<HTMLInputElement, DatePickerProps>(
  ({ value, onChange, label, className, defaultValue, ...props }, ref) => {
    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (onChange) {
        onChange(e.target.value)
      }
    }

    // Determine if this is a controlled or uncontrolled component
    const isControlled = value !== undefined
    const inputProps = isControlled 
      ? { value: value || "" }
      : { defaultValue: defaultValue || "" }

    const inputElement = (
      <input
        ref={ref}
        type="date"
        onChange={handleChange}
        className={cn(
          "block w-full border border-gray-300 px-3 py-2 text-sm disabled:bg-gray-100 disabled:text-black focus:ring-1 focus:ring-light-teal focus:border-light-teal",
          // Add mt-1 if not already specified in className and no label
          !className?.includes('mt-') && !label && "mt-1",
          className
        )}
        {...inputProps}
        {...props}
      />
    )

    if (label) {
      return (
        <div>
          <label htmlFor={props.id} className="block text-sm font-medium text-gray-700 mb-2">
            {label}
          </label>
          {inputElement}
        </div>
      )
    }

    return inputElement
  }
)

DatePicker.displayName = "DatePicker"
