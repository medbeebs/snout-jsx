import { createElement, type Element } from "./index";

export { createElement } from "./index";
export type { Element } from "./index";

export function jsx(type: string | Function, props: Record<string, any>, key?: string): Element {
    const { children, ...restProps } = props;
    return createElement(type, { ...restProps, key }, children);
}

export function jsxs(type: string | Function, props: Record<string, any>, key?: string): Element {
    return jsx(type, props, key);
}

// For development builds
export const jsxDEV = jsx;
