import * as r from "./patterns";
export { categories } from "./patterns";
type Category = keyof typeof r.categories;
export interface Options {
    disabled?: Category[];
    level?: "off" | "explicit" | "affection";
    threshold?: number;
    allow?: string[];
    privateWords?: string[];
}
export interface Edit {
    start: number;
    end: number;
    hide: boolean;
}
export interface Message {
    text: string;
    mine?: boolean;
    name?: string;
    date?: string;
    time?: string;
    position?: number;
    edits?: Edit[];
}
export interface Part {
    start: number;
    end: number;
    text: string;
    reason?: string;
    pending?: boolean;
}
export declare function review(messages: Message[], options?: Options): Part[][];
