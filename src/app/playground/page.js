import { Button } from "@/components/ui/Button";
import { DateInput } from "@/components/ui/DateInput";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { FormField } from "@/components/patterns/custom-form/FormField";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { SectionRow } from "@/components/patterns/section-row/SectionRow";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import "./playground.css";

export default function PlaygroundPage() {
    return (
        <main className="playground">
            <h1>FlowOui Components</h1>

            <section>
                <h2>Button</h2>
                <div className="playground__row">
                    <Button>Search</Button>
                    <Button variant="secondary">All clients (24)</Button>
                    <Button disabled>Disabled</Button>
                    <Button href="/client/intake">Link button</Button>
                </div>
            </section>

            <section>
                <h2>Input</h2>
                <div className="playground__stack">
                    <Input placeholder="Input" />
                    <Input placeholder="Input" aria-invalid />
                    <Input placeholder="Disabled" disabled />
                </div>
            </section>

            <section>
                <h2>DateInput</h2>
                <form id="date-form" className="playground__stack">
                    <DateInput id="pg-date" name="date" label="Date" />
                    <DateInput
                        id="pg-dob"
                        name="dob"
                        label="Date of birth"
                        max="2026-11-25"
                    />
                    <DateInput
                        id="pg-month"
                        name="month"
                        type="month"
                        label="From"
                    />
                    <DateInput
                        id="pg-saved"
                        name="saved"
                        label="Saved"
                        defaultValue="2031-04-09"
                    />
                </form>
            </section>

            <section>
                <h2>Label</h2>
                <div className="playground__stack playground__stack--tight">
                    <Label htmlFor="playground-label">Label</Label>
                    <Input id="playground-label" placeholder="Input" />
                </div>
            </section>

            <section>
                <h2>FormField</h2>
                <div className="playground__stack">
                    <FormField id="city" label="City *">
                        <Input id="city" placeholder="Vancouver" />
                    </FormField>
                    <FormField
                        id="postal"
                        label="Postal code *"
                        error="Please enter a postal code"
                    >
                        <Input id="postal" placeholder="V6B 1A1" aria-invalid />
                    </FormField>
                </div>
            </section>

            <section>
                <h2>ProgressBar</h2>
                <div className="playground__stack">
                    <ProgressBar value={0} aria-label="Empty" />
                    <ProgressBar value={40} aria-label="Partly done" />
                    <ProgressBar value={100} aria-label="Done" />
                </div>
            </section>

            <section>
                <h2>SectionRow</h2>
                <div className="playground__stack playground__stack--flush">
                    <SectionRow
                        href="/client/intake"
                        number={1}
                        title="Personal"
                        status="Complete"
                        complete
                    />
                    <SectionRow
                        href="/client/intake"
                        number={2}
                        title="Family"
                        status="In progress · Continue here"
                    />
                    <SectionRow
                        href="/client/intake"
                        number={3}
                        title="Address"
                        status="Not started"
                    />
                </div>
            </section>

            <section>
                <h2>Select</h2>
                <div className="playground__stack">
                    <Select defaultValue="">
                        <option value="">Select country</option>
                        <option>Canada</option>
                        <option>Korea, South</option>
                    </Select>
                    <Select defaultValue="" aria-invalid>
                        <option value="">Yes / No</option>
                        <option value="yes">Yes</option>
                        <option value="no">No</option>
                    </Select>
                    <Select disabled>
                        <option>Disabled</option>
                    </Select>
                </div>
            </section>

            <section>
                <h2>Textarea</h2>
                <div className="playground__stack">
                    <Textarea placeholder="Enter details" />
                    <Textarea placeholder="Enter details" aria-invalid />
                    <Textarea placeholder="Not required" disabled />
                </div>
            </section>
        </main>
    );
}
