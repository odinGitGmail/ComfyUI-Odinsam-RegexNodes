/**
 * 输出口随「模式」切换：
 * - 是否匹配 → 两个布尔口：真、假
 * - 提取整段 / 按组提取 → STRING（字符串列表，后端按列表展开）
 * - 替换文本 → STRING（字符串）
 * 「替换内容」和「次数」只在模式为替换文本时出现，由本脚本隐藏。
 * 旧图里的「提取 / 匹配 / 替换」在加载时改写成新文案。
 * Vue 界面不认控件 hidden，所以同时收起 KIT 套出来的壳。
 */
import { app } from "../../scripts/app.js";

const NODE_TYPE = "OdinSamRegex";
const MODE_WIDGET = "模式";
const REPLACE_ONLY = ["替换内容", "count"];

const OUTPUTS = {
    提取整段: [{ name: "texts", label: "字符串列表", type: "STRING" }],
    按组提取: [{ name: "texts", label: "字符串列表", type: "STRING" }],
    是否匹配: [
        { name: "yes", label: "真", type: "BOOLEAN" },
        { name: "no", label: "假", type: "BOOLEAN" },
    ],
    替换文本: [{ name: "text", label: "字符串", type: "STRING" }],
};

/** 已保存工作流里的旧模式值。 */
const LEGACY_MODE = {
    提取: "提取整段",
    匹配: "是否匹配",
    替换: "替换文本",
};

/**
 * @param {object} node
 * @param {string} name
 */
function findWidget(node, name) {
    return (node.widgets || []).find((widget) => widget?.name === name) || null;
}

/**
 * 藏起或露出一个控件，以及 KIT 为它套的壳。
 * @param {object} node
 * @param {string} name
 * @param {boolean} shown
 */
function setWidgetShown(node, name, shown) {
    const targets = [findWidget(node, name), findWidget(node, `osk_shell__${name}`)];
    for (const widget of targets) {
        if (!widget) continue;
        if (!widget.__regexOrigin) {
            const currentType = String(widget.type || "");
            widget.__regexOrigin = {
                type: currentType.toLowerCase().includes("hidden") ? "" : widget.type,
                computeSize: widget.computeSize,
                hasComputeSize: Object.prototype.hasOwnProperty.call(widget, "computeSize"),
            };
        }
        widget.options = widget.options || {};
        if (shown) {
            const origin = widget.__regexOrigin;
            if (origin.type) widget.type = origin.type;
            widget.hidden = false;
            widget.options.hidden = false;
            if (origin.hasComputeSize) {
                widget.computeSize = origin.computeSize;
            } else {
                try {
                    delete widget.computeSize;
                } catch (_) {
                    widget.computeSize = undefined;
                }
            }
        } else {
            widget.hidden = true;
            widget.options.hidden = true;
            widget.computeSize = () => [0, -4];
        }
        const el = widget.element || widget.inputEl;
        if (el?.style) {
            el.style.display = shown ? "" : "none";
        }
    }
}

/**
 * 读当前模式，并把旧文案改写成新的四条。
 * @param {object} node
 * @returns {string}
 */
function currentMode(node) {
    const widget = findWidget(node, MODE_WIDGET);
    const raw = widget?.value || "提取整段";
    const next = LEGACY_MODE[raw] || raw;
    if (widget && next !== raw) widget.value = next;
    return next;
}

/**
 * @param {object} node
 */
function syncReplaceFields(node) {
    const mode = currentMode(node);
    const shown = mode === "替换文本";
    for (const name of REPLACE_ONLY) {
        setWidgetShown(node, name, shown);
    }
}

/**
 * @param {string|undefined} inputType
 * @param {string} outputType
 */
function inputAccepts(inputType, outputType) {
    if (!inputType || inputType === "*" || outputType === "*") return true;
    const accepted = String(inputType)
        .split(",")
        .map((part) => part.trim());
    return accepted.includes("*") || accepted.includes(outputType);
}

/**
 * @param {object} node
 * @param {number} slot
 */
function dropAllLinks(node, slot) {
    const output = node.outputs?.[slot];
    const graph = node.graph;
    const linkIds = Array.isArray(output?.links) ? [...output.links] : [];
    for (const linkId of linkIds) {
        const link = graph?.links?.[linkId];
        try {
            node.disconnectOutput?.(slot, link);
        } catch (_) {
            /* 单条拆失败时改走整口断开 */
        }
        try {
            graph?.removeLink?.(linkId);
        } catch (_) {
            /* 线已经不在图上 */
        }
    }
}

/**
 * 类型变了、且下游口接不住时，拆掉这一条线。
 * @param {object} node
 * @param {number} slot
 * @param {{ type: string }} spec
 */
function dropIncompatibleLinks(node, slot, spec) {
    const output = node.outputs?.[slot];
    const graph = node.graph;
    const linkIds = Array.isArray(output?.links) ? [...output.links] : [];
    for (const linkId of linkIds) {
        const link = graph?.links?.[linkId];
        const target = link ? graph.getNodeById?.(link.target_id) : null;
        const input = target?.inputs?.[link.target_slot];
        if (input && inputAccepts(input.type, spec.type)) continue;
        try {
            node.disconnectOutput?.(slot, link);
        } catch (_) {
            /* 单条拆失败时改走整口断开 */
        }
        try {
            graph?.removeLink?.(linkId);
        } catch (_) {
            /* 线已经不在图上 */
        }
    }
}

/**
 * @param {object} node
 */
function syncOutput(node) {
    const typeName = node?.comfyClass || node?.type;
    if (typeName !== NODE_TYPE) return;

    const mode = currentMode(node);
    const specs = OUTPUTS[mode] || OUTPUTS["提取整段"];
    if (!node.outputs) node.outputs = [];

    while (node.outputs.length > specs.length) {
        const last = node.outputs.length - 1;
        dropAllLinks(node, last);
        try {
            node.removeOutput?.(last);
        } catch (err) {
            console.warn("[RegexNodes] removeOutput failed", err);
            break;
        }
    }

    for (let index = 0; index < specs.length; index += 1) {
        const spec = specs[index];
        if (!node.outputs[index]) {
            node.addOutput?.(spec.name, spec.type);
        }
        const output = node.outputs[index];
        if (!output) continue;
        const changed = output.type !== spec.type || output.name !== spec.name;
        if (changed) dropIncompatibleLinks(node, index, spec);
        output.name = spec.name;
        output.type = spec.type;
        output.label = spec.label;
    }

    syncReplaceFields(node);
    node.setDirtyCanvas?.(true, true);
}

/**
 * @param {object} node
 */
function bindMode(node) {
    const widget = findWidget(node, MODE_WIDGET);
    if (!widget || widget.__regexOutputBound) return;
    widget.__regexOutputBound = true;
    const previous = widget.callback;
    widget.callback = function () {
        const result = previous?.apply(this, arguments);
        try {
            syncOutput(node);
        } catch (err) {
            console.warn("[RegexNodes] sync output failed", err);
        }
        return result;
    };
}

/**
 * @param {object} node
 */
function setupNode(node) {
    const typeName = node?.comfyClass || node?.type;
    if (typeName !== NODE_TYPE) return;
    bindMode(node);
    syncOutput(node);
    if (node.__regexOutputRetry) return;
    node.__regexOutputRetry = true;
    for (const delay of [0, 80, 300, 800, 1600]) {
        setTimeout(() => {
            try {
                bindMode(node);
                syncOutput(node);
            } catch (err) {
                console.warn("[RegexNodes] output sync retry failed", err);
            }
        }, delay);
    }
}

app.registerExtension({
    name: "OdinSam.Regex.Output",

    async nodeCreated(node) {
        setupNode(node);
    },

    async beforeRegisterNodeDef(nodeType, nodeData) {
        if (nodeData?.name !== NODE_TYPE) return;
        const previous = nodeType.prototype.onConfigure;
        nodeType.prototype.onConfigure = function () {
            const result = previous?.apply(this, arguments);
            setupNode(this);
            return result;
        };
    },
});
