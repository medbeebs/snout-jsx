import { type Element as SnoutElement } from "./index";

declare global {
    namespace JSX {
        type Element = SnoutElement;
        type IntrinsicElements = {
            [K in keyof HTMLElementTagNameMap]: {
                [P in keyof HTMLElementTagNameMap[K]]?: HTMLElementTagNameMap[K][P];
            } & {
                children?: SnoutElement | SnoutElement[] | string | number;
                key?: string | number;
            };
        };

        interface ElementAttributesProperty {
            props: {};
        }

        interface ElementChildrenAttribute {
            children: {};
        }
    }
}
