async function tryGetExpands() {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let expand_buttons = document.getElementsByClassName("expand-operation");
  while (expand_buttons.length == 0) {
    await sleep(800);
    expand_buttons = document.getElementsByClassName("expand-operation");
  }

  return expand_buttons;
}

window.onload = async function init() {
  let expand_buttons = await tryGetExpands();
  console.log(expand_buttons);

  let modelsButton = document.querySelector(".models-control");
  console.log(modelsButton);

  var expanded = true;
  function toggleExpandOnClick() {
    console.log("Clicked");
    expanded = !expanded;
    console.log("New expanded value: " + expanded);

    for (let elem of expand_buttons) {
      console.log(`Element's ariaExpanded: ` + elem.ariaExpanded);

      if (elem.ariaExpanded !== expanded.toString()) {
        elem.click();
      }
    }

    if (modelsButton.ariaExpanded !== expanded.toString()) {
      modelsButton.click();
    }

    const btn = document.querySelector("#collapseButtonId");
    if (expanded) {
      btn.innerHTML = "<span>Collapse</span>";
    }
    btn.innerHTML = "<span>Expand</span>";
  }

  var toggleExpand = document.createElement("button");
  toggleExpand.className = "btn";
  toggleExpand.onclick = toggleExpandOnClick;
  toggleExpand.title = "Collapse all";
  toggleExpand.innerHTML = "<span>Collapse</span>";
  toggleExpand.id = "collapseButtonId";

  const authWrapper = document.querySelector(".auth-wrapper");
  if (authWrapper !== null) {
    authWrapper.appendChild(toggleExpand);
    return;
  }

  console.log(`authWrapper !== null: ${authWrapper !== null}`);

  const myAuthWrapper = document.createElement("div");
  myAuthWrapper.className = "auth-wrapper";
  myAuthWrapper.appendChild(toggleExpand);

  const schemes = document.querySelector("section.schemes");
  if (schemes !== null) {
    schemes.appendChild(myAuthWrapper);
    return;
  }

  console.log(`schemes !== null: ${schemes !== null}`);

  const mySchemes = document.createElement("section");
  mySchemes.appendChild(myAuthWrapper);
  mySchemes.classList = "schemes wrapper block col-12";

  const schemeContainer = document.querySelector(".scheme-container");
  if (schemeContainer !== null) {
    schemeContainer.appendChild(mySchemes);
    return;
  }

  const mySchemeContainer = document.createElement("div", (opt) => {
    opt.className(".scheme-container");
  });
  mySchemeContainer.appendChild(mySchemes);
  mySchemeContainer.className = "scheme-container";

  const body = document.querySelector("div > .information-container");

  if (body === null) {
    console.error(
      "Error occurred 'div > .information-container' does not exists"
    );
    return;
  }

  body.appendChild(mySchemeContainer);
  console.log(mySchemeContainer);

  console.log(body);
};
