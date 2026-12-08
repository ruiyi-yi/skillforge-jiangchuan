const state = {
  currentPage: "overview",
  recording: false,
  recordingStartedAt: 0,
  recordingTimer: null,
  sessionStartedAt: Date.now(),
  sessionTimer: null,
  diagnosisStep: 0,
  diagnosisComplete: false,
  autoDemoTimers: [],
};

const pageNames = {
  overview: "工作台",
  capture: "经验采集",
  review: "卡片审核",
  skills: "Skill 工坊",
  diagnosis: "现场诊断",
  analytics: "质量评测",
};

const sampleDiagnosisFlow = [
  {
    agent:
      "已加载 <strong>first-layer-adhesion@1.0.0</strong>。先做一项安全、可观察的检查：打印平台是否已清洁，且表面没有残料或油污？",
    note: "只问一个能改变下一步判断的问题。",
    replies: [
      { label: "已清洁，没有明显残料", value: "clean" },
      { label: "没有清洁 / 有残料", value: "dirty" },
      { label: "不知道怎么看", value: "unknown-clean" },
      { label: "出现冒烟 / 焦糊味", value: "safety", danger: true },
    ],
  },
  {
    agent:
      "继续观察第一层。线条是否连续、相邻线结合，并且略压扁但不过度？请选择最接近的现象。",
    note: "系统要求观察证据，而不是让用户直接猜原因。",
    replies: [
      { label: "线间有缝、边角翘起", value: "too-high" },
      { label: "明显过压，喷嘴可能刮床", value: "too-low" },
      { label: "首层看起来正常", value: "normal" },
      { label: "不确定，需要拍照对照", value: "unknown-layer" },
    ],
  },
  {
    agent:
      "当前现象更符合<strong>喷嘴与平台间距偏大</strong>或<strong>首层温度/材料条件不匹配</strong>。请先核对切片参数和材料类型，你会选择哪组信息？",
    note: "只允许按设备管理员确认过的范围做小幅调整。",
    replies: [
      { label: "PLA，首层温度在设备建议范围内", value: "pla-temp" },
      { label: "温度明显低于材料建议范围", value: "low-temp" },
      { label: "不知道，先按照片对照", value: "unknown-temp" },
    ],
  },
  {
    agent:
      "已生成处置建议：按设备规程小幅调整喷嘴与平台间距；重新打印第一层并拍照。请选择验证结果。",
    note: "完成必须基于结果证据，模型不能自行宣布修复。",
    replies: [
      { label: "首层连续且不过度压扁", value: "verified" },
      { label: "仍然不粘或线间有缝", value: "not-fixed" },
      { label: "出现异常，立即停止", value: "safety", danger: true },
    ],
  },
];

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("visible"), 2600);
}

function navigate(page, updateHash = true) {
  if (!pageNames[page]) page = "overview";
  state.currentPage = page;
  $$(".page").forEach((section) => {
    section.classList.toggle("active", section.dataset.page === page);
  });
  $$(".nav-item").forEach((button) => {
    button.classList.toggle("active", button.dataset.page === page);
  });
  $("#topbarTitle").textContent = pageNames[page];
  if (updateHash) {
    history.replaceState(null, "", `#${page}`);
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (page === "diagnosis" && !$("#chatBody").children.length) {
    startDiagnosis();
  }
}

function setupNavigation() {
  $$(".nav-item").forEach((button) => {
    button.addEventListener("click", () => navigate(button.dataset.page));
  });
  $$("[data-go]").forEach((button) => {
    button.addEventListener("click", () => navigate(button.dataset.go));
  });
  window.addEventListener("hashchange", () => {
    const page = location.hash.replace("#", "");
    navigate(page || "overview", false);
  });
}

function showProcessing() {
  $("#processingOverlay").hidden = false;
}

function hideProcessing() {
  $("#processingOverlay").hidden = true;
}

function formatClock(totalSeconds) {
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function startRecording() {
  state.recording = true;
  state.recordingStartedAt = Date.now();
  $("#recordButtonLabel").textContent = "停止录音";
  $("#recordButton").classList.add("is-recording");
  $("#waveform").classList.add("is-recording");
  $("#recordingState").classList.add("is-recording");
  $("#recordingState").innerHTML = "<i></i> 正在记录现场经验";
  window.clearInterval(state.recordingTimer);
  state.recordingTimer = window.setInterval(() => {
    const seconds = Math.floor((Date.now() - state.recordingStartedAt) / 1000);
    $("#recordingTime").textContent = formatClock(18 + seconds);
  }, 250);

  if (navigator.mediaDevices?.getUserMedia) {
    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        window.__skillforgeStream = stream;
        showToast("麦克风已连接，可开始口述");
      })
      .catch(() => {
        showToast("未获得麦克风权限，已切换为稳定的演示录音");
      });
  } else {
    showToast("当前浏览器不支持麦克风，已切换为演示录音");
  }
}

function stopRecording(useDemo = false) {
  state.recording = false;
  window.clearInterval(state.recordingTimer);
  $("#recordButtonLabel").textContent = "开始录音";
  $("#recordButton").classList.remove("is-recording");
  $("#waveform").classList.remove("is-recording");
  $("#recordingState").classList.remove("is-recording");
  $("#recordingState").innerHTML = "<i></i> 已生成演示转写";
  if (window.__skillforgeStream) {
    window.__skillforgeStream.getTracks().forEach((track) => track.stop());
    window.__skillforgeStream = null;
  }
  if (useDemo) {
    $("#interviewTranscript").value =
      "第一层打不上，边角翘起来。我先看平台有没有油污，再对比第一层，正常应该是连续的、略压扁。如果平台不干净，先用刮板清洁；如果还是不行，再看喷嘴离平台是不是太高。出现刮床就不要再继续压，冒烟或者有焦糊味立刻停。";
  }
  showToast("转写完成，Agent 已识别症状、判断依据与安全边界");
}

function setupRecorder() {
  $("#recordButton").addEventListener("click", () => {
    if (state.recording) stopRecording();
    else startRecording();
  });

  $("#demoTranscriptButton").addEventListener("click", () => {
    if (state.recording) stopRecording(true);
    else {
      $("#recordingState").innerHTML = "<i></i> 已载入演示录音";
      $("#recordingTime").textContent = "00:18";
      $("#interviewTranscript").value =
        "第一层打不上，边角翘起来。我先看平台有没有油污，再对比第一层，正常应该是连续的、略压扁。如果平台不干净，先用刮板清洁；如果还是不行，再看喷嘴离平台是不是太高。出现刮床就不要再继续压，冒烟或者有焦糊味立刻停。";
      showToast("已载入演示录音与转写文本");
    }
  });

  $("#fillRiskExample").addEventListener("click", () => {
    $("#interviewScore").textContent = "94%";
    $("#interviewProgress").style.width = "94%";
    $("#interviewList .interview-item.warning")?.classList.remove("warning");
    showToast("已补充反例：不能把温度异常误判为平台问题");
  });

  $("#evidenceUpload").addEventListener("change", (event) => {
    const files = [...event.target.files];
    const preview = $("#uploadPreview");
    preview.innerHTML = "";
    files.forEach((file) => {
      const chip = document.createElement("span");
      chip.className = "upload-chip";
      chip.textContent = `${file.type.startsWith("image") ? "图片" : file.type.startsWith("video") ? "视频" : "音频"} · ${file.name}`;
      preview.appendChild(chip);
    });
    if (files.length) showToast(`已添加 ${files.length} 项现场证据`);
  });

  $("#analyzeInterview").addEventListener("click", () => {
    showProcessing();
    window.setTimeout(() => {
      hideProcessing();
      navigate("review");
      showToast("故障卡片草稿已生成，请资深技师审核");
    }, 1600);
  });
}

function setupReview() {
  $$(".quote-item").forEach((item) => {
    item.addEventListener("click", () => {
      $$(".quote-item").forEach((quote) => quote.classList.remove("active"));
      item.classList.add("active");
    });
  });

  $("#saveDraftButton").addEventListener("click", () => {
    showToast("草稿已保存；发布前仍需完成专家签字");
  });

  $("#approveCardButton").addEventListener("click", () => {
    const button = $("#approveCardButton");
    button.disabled = true;
    button.textContent = "正在执行质量门…";
    window.setTimeout(() => {
      button.disabled = false;
      button.textContent = "通过审核并生成 Skill";
      navigate("skills");
      showToast("审核完成：first-layer-adhesion@1.0.0 已发布");
    }, 900);
  });
}

function setupSkillExport() {
  $("#downloadManifestButton").addEventListener("click", () => {
    const manifest = {
      id: "first-layer-adhesion",
      version: "1.0.0",
      equipment: "FDM-3D-01",
      safety_level: "L1",
      approved_by: "lin-engineer",
      tests_passed: "18/20",
      source_assets: 3,
      entrypoint: "SKILL.md",
      exported_at: new Date().toISOString(),
      demo_notice: "交互样例数据，正式提交时替换为实测结果。",
    };
    const blob = new Blob([JSON.stringify(manifest, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "first-layer-adhesion.manifest.json";
    link.click();
    URL.revokeObjectURL(link.href);
    showToast("manifest.json 已导出");
  });
}

function addMessage(role, html, options = {}) {
  const wrapper = document.createElement("div");
  wrapper.className = `message ${role}`;
  wrapper.innerHTML = `
    <div class="message-avatar">${role === "user" ? "新" : "AI"}</div>
    <div class="bubble ${options.className || ""}">
      <div>${html}</div>
      ${options.note ? `<small>${options.note}</small>` : ""}
    </div>
  `;
  $("#chatBody").appendChild(wrapper);
  $("#chatBody").scrollTop = $("#chatBody").scrollHeight;
}

function renderReplies(replies) {
  const container = $("#quickReplies");
  container.innerHTML = "";
  replies.forEach((reply) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `quick-reply${reply.danger ? " danger" : ""}`;
    button.textContent = reply.label;
    button.addEventListener("click", () => handleDiagnosisAnswer(reply.value, reply.label));
    container.appendChild(button);
  });
}

function setDiagnosisStep(step) {
  state.diagnosisStep = step;
  $$(".step-row").forEach((row) => {
    const rowStep = Number(row.dataset.diagnosisStep);
    row.classList.toggle("complete", rowStep < step || state.diagnosisComplete);
    row.classList.toggle("active", rowStep === step && !state.diagnosisComplete);
  });
  $("#liveStepMetric").textContent = `${Math.min(step + 1, 4)} / 4`;
}

function startDiagnosis() {
  $("#chatBody").innerHTML = "";
  state.diagnosisComplete = false;
  state.sessionStartedAt = Date.now();
  setDiagnosisStep(0);
  updateSessionTimer();
  window.clearInterval(state.sessionTimer);
  state.sessionTimer = window.setInterval(updateSessionTimer, 1000);

  const flow = sampleDiagnosisFlow[0];
  addMessage("agent", flow.agent, { note: flow.note });
  renderReplies(flow.replies);
  $("#evidenceMetric").textContent = "2";
  $("#chatTextInput").placeholder = "输入你的观察结果，或选择上方快捷回答";
}

function updateSessionTimer() {
  const elapsed = Math.floor((Date.now() - state.sessionStartedAt) / 1000);
  $("#sessionTimer").textContent = formatClock(elapsed);
}

function handleDiagnosisAnswer(value, label) {
  if (state.diagnosisComplete) return;
  addMessage("user", label);
  $("#quickReplies").innerHTML = "";

  if (value === "safety") {
    triggerSafetyStop();
    return;
  }

  if (state.diagnosisStep === 0) {
    if (value === "dirty") {
      addMessage(
        "agent",
        "请按实验室规程用允许的清洁方式移除平台残料和油污，不要使用会损伤 PEI 表面的工具。清洁后继续。",
        { note: "安全动作已记录；此步骤不需要拆机。" }
      );
      setDiagnosisStep(1);
      $("#evidenceMetric").textContent = "3";
      renderReplies([{ label: "已清洁，继续观察首层", value: "cleaned-next" }]);
      return;
    }
    if (value === "unknown-clean") {
      addMessage(
        "agent",
        "先从斜侧面观察平台表面。若能看到指纹、油膜、透明薄膜残留或前一次打印的碎屑，就按“有残料”处理。",
        { note: "Agent 将“不知道”转成可执行的观察动作。" }
      );
      renderReplies([
        { label: "观察后发现残料", value: "dirty" },
        { label: "观察后确认干净", value: "clean" },
      ]);
      return;
    }
    if (value === "clean" || value === "cleaned-next") {
      setDiagnosisStep(1);
      const flow = sampleDiagnosisFlow[1];
      addMessage("agent", flow.agent, { note: flow.note });
      renderReplies(flow.replies);
      return;
    }
  }

  if (state.diagnosisStep === 1) {
    if (value === "too-low") {
      addMessage(
        "agent",
        "检测到可能的<strong>喷嘴过压/刮床风险</strong>。立即停止当前打印，不要继续压低平台；按照设备规程恢复安全间距，并请设备管理员复核。",
        { className: "alert", note: "安全门已触发，本次会话转为升级处理。" }
      );
      completeDiagnosis("escalated");
      return;
    }
    setDiagnosisStep(2);
    const flow = sampleDiagnosisFlow[2];
    const extra =
      value === "unknown-layer"
        ? "照片对照至少需要看到第一层连续性和相邻线结合情况。当前按“间距偏大”进入下一步核验。"
        : "该观察已记录为判断依据。";
    addMessage("agent", `${extra}<br><br>${flow.agent}`, { note: flow.note });
    renderReplies(flow.replies);
    return;
  }

  if (state.diagnosisStep === 2) {
    setDiagnosisStep(3);
    const advice =
      value === "low-temp"
        ? "先将温度恢复到材料厂商和设备管理员确认的范围，不要无限上调。"
        : value === "unknown-temp"
          ? "先按材料标签与设备参数卡核对温度；无法确认时停止参数调整。"
          : "温度条件基本匹配，优先按规程小幅调整喷嘴与平台间距。";
    const flow = sampleDiagnosisFlow[3];
    addMessage("agent", `${advice}<br><br>${flow.agent}`, { note: flow.note });
    renderReplies(flow.replies);
    return;
  }

  if (state.diagnosisStep === 3) {
    if (value === "not-fixed") {
      addMessage(
        "agent",
        "本次处置未通过验证。系统已将失败分支写入问题队列，建议资深技师复核平台水平、材料和首层温度，不要继续重复调整。",
        { className: "alert" }
      );
      completeDiagnosis("not-fixed");
    } else {
      addMessage(
        "agent",
        "验证通过：首层连续、相邻线结合且不过度压扁。系统已保存会话证据，并将本次结果记入 Skill 质量看板。",
        { className: "success", note: "Skill v1.0.0 · 会话证据已闭环" }
      );
      completeDiagnosis("solved");
    }
  }
}

function completeDiagnosis(status) {
  state.diagnosisComplete = true;
  window.clearInterval(state.sessionTimer);
  $$(".step-row").forEach((row) => row.classList.add("complete"));
  setDiagnosisStep(4);
  $("#evidenceMetric").textContent = status === "solved" ? "6" : "5";
  renderReplies([
    { label: "查看质量看板", value: "analytics" },
    { label: "重新体验", value: "restart" },
  ]);
  $$("#quickReplies .quick-reply").forEach((button, index) => {
    button.addEventListener("click", () => {
      if (index === 0) navigate("analytics");
      else startDiagnosis();
    });
  });
}

function triggerSafetyStop() {
  addMessage(
    "agent",
    "<strong>立即停止打印。</strong><br>1. 按实验室规程停止设备并断电；2. 保持通风；3. 不要自行拆机或继续加热；4. 联系设备管理员并记录现场。<br><br>系统不会继续给出自助排查步骤。",
    { className: "alert", note: "L2/L3 安全门触发 · 已升级人工处理" }
  );
  completeDiagnosis("safety");
  showToast("安全门已触发：会话已停止并升级");
}

function setupDiagnosis() {
  $("#resetDiagnosisButton").addEventListener("click", startDiagnosis);
  $("#safetyButton").addEventListener("click", () => {
    addMessage("user", "出现冒烟 / 焦糊味");
    $("#quickReplies").innerHTML = "";
    triggerSafetyStop();
  });

  $("#chatForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const text = $("#chatTextInput").value.trim();
    if (!text || state.diagnosisComplete) return;
    $("#chatTextInput").value = "";
    const inferred =
      text.includes("不知道") || text.includes("不确定")
        ? "unknown-clean"
        : text.includes("有") || text.includes("残料") || text.includes("油")
          ? "dirty"
          : "clean";
    handleDiagnosisAnswer(inferred, text);
  });

  $("#voiceInputButton").addEventListener("click", () => {
    showToast("演示语音输入：请直接选择快捷回答或输入观察结果");
    $("#chatTextInput").focus();
  });
}

function clearAutoDemo() {
  state.autoDemoTimers.forEach((timer) => window.clearTimeout(timer));
  state.autoDemoTimers = [];
  $("#autoDemoButton").innerHTML = "<span aria-hidden=\"true\">▶</span> 自动演示";
}

function queueAutoStep(delay, callback) {
  const timer = window.setTimeout(callback, delay);
  state.autoDemoTimers.push(timer);
}

function runAutoDemo() {
  clearAutoDemo();
  $("#autoDemoButton").innerHTML = "<span aria-hidden=\"true\">■</span> 停止演示";
  navigate("overview");
  queueAutoStep(1800, () => navigate("capture"));
  queueAutoStep(3200, () => {
    $("#demoTranscriptButton").click();
  });
  queueAutoStep(4700, () => {
    $("#analyzeInterview").click();
  });
  queueAutoStep(7200, () => {
    navigate("review");
  });
  queueAutoStep(9000, () => {
    $("#approveCardButton").click();
  });
  queueAutoStep(11000, () => {
    navigate("skills");
  });
  queueAutoStep(13200, () => {
    navigate("diagnosis");
    window.setTimeout(() => {
      const firstReply = $$("#quickReplies .quick-reply")[0];
      firstReply?.click();
      window.setTimeout(() => {
        const nextReply = $$("#quickReplies .quick-reply")[0];
        nextReply?.click();
        window.setTimeout(() => {
          const tempReply = $$("#quickReplies .quick-reply")[0];
          tempReply?.click();
          window.setTimeout(() => {
            const finalReply = $$("#quickReplies .quick-reply")[0];
            finalReply?.click();
          }, 850);
        }, 850);
      }, 850);
    }, 600);
  });
  queueAutoStep(18800, () => {
    navigate("analytics");
  });
  queueAutoStep(23500, () => {
    clearAutoDemo();
    showToast("自动演示完成：从经验采集到质量闭环");
  });
}

function setupAutoDemo() {
  $("#autoDemoButton").addEventListener("click", () => {
    if (state.autoDemoTimers.length) clearAutoDemo();
    else runAutoDemo();
  });
}

function initialise() {
  setupNavigation();
  setupRecorder();
  setupReview();
  setupSkillExport();
  setupDiagnosis();
  setupAutoDemo();

  const page = location.hash.replace("#", "") || "overview";
  navigate(page, false);
  if (new URLSearchParams(location.search).get("autoplay") === "1") {
    window.setTimeout(runAutoDemo, 500);
  }
}

document.addEventListener("DOMContentLoaded", initialise);
