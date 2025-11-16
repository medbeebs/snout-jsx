type Props = Record<string, any>;
export type PropsWithChildren<P = Props> = P & { children: Element[] };
export type Element = { type: null | string | "TEXT_ELEMENT" | Function; props: PropsWithChildren };
export type SnoutNode = Element | string;

type Hook = {
    state: any;
    queue: Function[];
};
type FiberElement = Element & {
    props: PropsWithChildren;
    dom: Node | null;
    parent: FiberElement | null;
    child: FiberElement | null;
    sibling: FiberElement | null;
    alternate: FiberElement | null;
    effectTag: "PLACEMENT" | "UPDATE" | "DELETION" | null;
    hooks: Hook[];
};

let nextUnitOfWork: FiberElement | null = null;
let currentRoot: FiberElement | null = null;
let wipRoot: FiberElement | null = null;
let deletions: (FiberElement | null)[] | null = null;

let wipFiber: FiberElement | null = null;
let hookIndex: number | null = null;

function createTextElement(content: any): Element {
    return {
        type: "TEXT_ELEMENT",
        props: {
            nodeValue: String(content),
            children: [],
        },
    };
}

function createElement(type: string | Function, props: Props, ...children: SnoutNode[]): Element {
    return {
        type,
        props: {
            ...props,
            children: children.map(child => (typeof child === "object" ? child : createTextElement(child))),
        },
    };
}

const isEvent = (key: string) => key.startsWith("on");
const isProperty = (key: string) => key !== "children" && !isEvent(key);
const isNew = (prev: Props, next: Props) => (key: string) => prev[key] !== next[key];
const isGone = (_prev: Props, next: Props) => (key: string) => !(key in next);

function updateDom(dom: Node, prevProps: Props, nextProps: Props) {
    // Remove old/changed event listeners
    Object.keys(prevProps)
        .filter(isEvent)
        .filter(key => !(key in nextProps) || isNew(prevProps, nextProps)(key))
        .forEach(name => {
            const eventType = name.toLowerCase().substring(2);
            dom.removeEventListener(eventType, prevProps[name]);
        });

    // Remove old properties
    Object.keys(prevProps)
        .filter(isProperty)
        .filter(isGone(prevProps, nextProps))
        .forEach(name => {
            // @ts-ignore
            dom[name] = "";
        });

    // Set new or changed properties
    Object.keys(nextProps)
        .filter(isProperty)
        .filter(isNew(prevProps, nextProps))
        .forEach(name => {
            // @ts-ignore
            dom[name] = nextProps[name];
        });

    // Add event listeners
    Object.keys(nextProps)
        .filter(isEvent)
        .filter(isNew(prevProps, nextProps))
        .forEach(name => {
            const eventType = name.toLowerCase().substring(2);
            dom.addEventListener(eventType, nextProps[name]);
        });
}

function createDom(fiber: FiberElement) {
    const dom =
        fiber.type == "TEXT_ELEMENT"
            ? document.createTextNode(fiber.props.nodeValue)
            : document.createElement(fiber.type as unknown as string);

    updateDom(dom, {}, fiber.props);

    return dom;
}

function commitDeletion(fiber: FiberElement | null, domParent: Node) {
    if (!fiber) return;

    if (fiber.dom) {
        domParent.removeChild(fiber.dom);
    } else {
        commitDeletion(fiber.child, domParent);
    }
}

function commitWork(fiber: FiberElement | null) {
    if (!fiber) {
        return;
    }

    let domParentFiber = fiber.parent;
    while (!domParentFiber?.dom) {
        domParentFiber = domParentFiber!.parent;
    }
    const domParent = domParentFiber.dom;

    if (fiber.effectTag === "PLACEMENT" && fiber.dom != null) {
        domParent.appendChild(fiber.dom);
    } else if (fiber.effectTag === "UPDATE" && fiber.dom != null) {
        updateDom(fiber.dom, fiber.alternate?.props ?? {}, fiber.props);
    } else if (fiber.effectTag === "DELETION") {
        commitDeletion(fiber, domParent);
    }

    commitWork(fiber.child);
    commitWork(fiber.sibling);
}

function commitRoot() {
    deletions?.forEach(commitWork);
    commitWork(wipRoot?.child ?? null);
    currentRoot = wipRoot;
    wipRoot = null;
}

function render(element: Element, container: Node) {
    wipRoot = {
        type: null,
        dom: container,
        props: {
            children: [element],
        },
        effectTag: null,
        parent: null,
        child: null,
        sibling: null,
        hooks: [],
        alternate: currentRoot,
    };
    deletions = [];
    nextUnitOfWork = wipRoot;
}

function reconcileChildren(wipFiber: FiberElement, elements: Element[]) {
    let index = 0;
    let oldFiber = wipFiber.alternate && wipFiber.alternate.child;
    let prevSibling: FiberElement | null = null;

    while (index < elements.length || oldFiber != null) {
        const element = elements[index];
        let newFiber: FiberElement | null = null;

        const sameType = oldFiber && element && element.type == oldFiber.type;

        if (sameType) {
            newFiber = {
                type: oldFiber!.type,
                props: element.props,
                dom: oldFiber!.dom,
                parent: wipFiber,
                child: null,
                sibling: null,
                alternate: oldFiber,
                effectTag: "UPDATE",
                hooks: [],
            };
        }
        if (element && !sameType) {
            newFiber = {
                type: element.type,
                props: element.props,
                dom: null,
                parent: wipFiber,
                child: null,
                sibling: null,
                alternate: null,
                effectTag: "PLACEMENT",
                hooks: [],
            };
        }
        if (oldFiber && !sameType) {
            oldFiber.effectTag = "DELETION";
            deletions!.push(oldFiber);
        }

        if (oldFiber) {
            oldFiber = oldFiber.sibling;
        }

        if (index === 0) {
            wipFiber.child = newFiber;
        } else if (element) {
            prevSibling!.sibling = newFiber;
        }

        prevSibling = newFiber;
        index++;
    }
}

function updateHostComponent(fiber: FiberElement) {
    if (!fiber.dom) {
        fiber.dom = createDom(fiber);
    }
    reconcileChildren(fiber, fiber.props.children);
}

function performUnitOfWork(fiber: FiberElement) {
    const isFunctionComponent = fiber.type instanceof Function;
    if (isFunctionComponent) {
        updateFunctionComponent(fiber);
    } else {
        updateHostComponent(fiber);
    }
    if (fiber.child) {
        return fiber.child;
    }
    let nextFiber: FiberElement | null = fiber;
    while (nextFiber) {
        if (nextFiber.sibling) {
            return nextFiber.sibling;
        }
        nextFiber = nextFiber.parent;
    }

    return null;
}

function updateFunctionComponent(fiber: FiberElement) {
    wipFiber = fiber;
    hookIndex = 0;
    wipFiber.hooks = [];
    const children = [(fiber.type as unknown as Function)(fiber.props)];
    reconcileChildren(fiber, children);
}

function useState<T>(initial: T): [T, (action: (state: T) => T) => void] {
    const oldHook = wipFiber!.alternate && wipFiber!.alternate.hooks && wipFiber!.alternate.hooks[hookIndex!];
    const hook: Hook = {
        state: oldHook ? oldHook.state : initial,
        queue: [],
    };

    const actions = oldHook ? oldHook.queue : [];
    actions.forEach(action => {
        hook.state = action(hook.state);
    });

    const setState = (action: (state: T) => T) => {
        hook.queue.push(action);
        wipRoot = {
            type: null,
            dom: currentRoot!.dom,
            props: currentRoot!.props,
            parent: null,
            child: null,
            sibling: null,
            effectTag: null,
            hooks: [],
            alternate: currentRoot,
        };
        nextUnitOfWork = wipRoot;
        deletions = [];
    };

    wipFiber!.hooks.push(hook);
    hookIndex!++;
    return [hook.state as T, setState];
}

function workLoop(deadline: IdleDeadline) {
    let shouldYield = false;
    while (nextUnitOfWork && !shouldYield) {
        nextUnitOfWork = performUnitOfWork(nextUnitOfWork);
        shouldYield = deadline.timeRemaining() < 1;
    }

    if (!nextUnitOfWork && wipRoot) {
        commitRoot();
    }

    requestIdleCallback(workLoop);
}

requestIdleCallback(workLoop);

export { createElement, render, useState };

const Snout = { createElement, render, useState };
export default Snout;
