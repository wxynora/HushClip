import type { Message, Part } from "./core";
export declare const skins: {
    原样: string[];
    手帐: string[];
    小票: string[];
    极简: string[];
    平成: string[];
    微信: string[];
    Telegram: string[];
    iMessage: string[];
    QQ: string[];
};
export declare const tapes: string[];
export interface Style {
    skin?: keyof typeof skins;
    tape?: string;
    font?: string;
    mix?: boolean;
    shift?: number;
    size?: number;
    paper?: string;
    names?: boolean;
    times?: boolean;
    avatars?: boolean;
    dates?: boolean;
    decor?: boolean;
    peerName?: string;
}
type Hit = {
    x: number;
    y: number;
    index: number;
    part: Part;
};
export declare function prepare(): Promise<void[]>;
export declare function card(messages: Message[], rows: Part[][], style?: Style): {
    canvas: HTMLCanvasElement;
    hits: Hit[];
    height: number;
};
export {};
