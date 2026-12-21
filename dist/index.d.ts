export * from "./core";
export * from "./card";
import { type Options, type Message, type Part } from "./core";
import { type Style } from "./card";
export interface Config extends Options, Style {
    onExport?: (image: Blob, index: number) => unknown;
    onCancel?: () => void;
    css?: string;
    first?: number;
    pages?: boolean;
}
export declare function mount(host: HTMLElement, source: Message[], config?: Config): {
    png: (index?: number) => Promise<Blob>;
    ready: Promise<void>;
    parts: () => Part[][];
    destroy: () => void;
};
