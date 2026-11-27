"use client";

import { useRef } from "react";
import Form from "next/form";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import "./FilterBar.css";

// Search box and drop-down filters above a staff list (BEM block: .filter-bar). Used by All clients,
// Review queue and Updates & Memo so they look and behave the same.
// It's a GET form, so the filters live in the URL (?q=…&visa=…) and pages read them from searchParams.
// Search runs on Enter or the magnifier; a drop-down applies as soon as it changes.
//   action    the page's URL, e.g. ROUTES.staff.clients
//   search    { value, label, placeholder, name = "q" }
//   filters   [{ name, label, value, options: [{ value, label }] }]: one drop-down each
//   hidden    { name: value }: other URL settings to keep (e.g. the chosen tab)
export function FilterBar({ action, search, filters = [], hidden = {} }) {
    const formRef = useRef(null);
    const submit = () => formRef.current?.requestSubmit();
    const searchName = search.name ?? "q";
    return (
        <Form
            ref={formRef}
            action={action}
            role="search"
            className="filter-bar"
            style={{ "--filter-count": filters.length }}
        >
            {Object.entries(hidden)
                .filter(([, value]) => value)
                .map(([name, value]) => (
                    <input key={name} type="hidden" name={name} value={value} />
                ))}
            <div className="filter-bar__search">
                <label
                    htmlFor={`filter-${searchName}`}
                    className="visually-hidden"
                >
                    {search.label}
                </label>
                <Input
                    variant="filter"
                    // A new key when the URL changes (e.g. Clear filters), so the box shows it.
                    key={search.value}
                    id={`filter-${searchName}`}
                    name={searchName}
                    type="search"
                    defaultValue={search.value}
                    placeholder={search.placeholder}
                />
                <button type="submit" className="filter-bar__go">
                    <Search aria-hidden />
                    <span className="visually-hidden">Search</span>
                </button>
            </div>
            {filters.map((filter) => (
                <div key={filter.name}>
                    <label
                        htmlFor={`filter-${filter.name}`}
                        className="visually-hidden"
                    >
                        {filter.label}
                    </label>
                    <Select
                        variant="filter"
                        key={filter.value}
                        id={`filter-${filter.name}`}
                        name={filter.name}
                        defaultValue={filter.value}
                        onChange={submit}
                    >
                        {filter.options.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </Select>
                </div>
            ))}
        </Form>
    );
}
