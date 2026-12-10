// TEMPORARY COMPATIBILITY - Archives of the Empire Vol. II (wfrp4e-archives2)
//
// The module adds a Star Sign stage to the v1 character generator (scripts/star-signs.js), which has been
// removed. This recreates that stage for the v2 staged character creation. It belongs in the module:
// move it there (registering through the wfrp4e:createCharacterCreationStages hook) and delete this file,
// its template (templates/apps/chargen/v2/stages/compat/star-sign.hbs) and its call in wfrp4e.js.

const MODULE_ID = "wfrp4e-archives2";

export class StarSignStage extends BaseCharacterCreationStage
{
    static DEFAULT_OPTIONS =
        {
            tag: "form",
            classes : ["star-sign", "wfrp4e"],
            window : {
                title : "WH.CharacterCreation.Stage",
                contentClasses : ["standard-form"],
                frame: false,
                positioned: false
            },
            actions : {
              rollStarSign: this._onRollStarSign
            }
        };

    static PARTS = {
        starSign : {template : "systems/wfrp4e/templates/apps/chargen/v2/stages/compat/star-sign.hbs", scrollable: [".sign-details"]},
        result : {template : "systems/wfrp4e/templates/apps/chargen/v2/stage-result.hbs"}
    };

    // Star sign traits in the module's compendium (same list as the v1 stage)
    static SIGNS = ['piUKD8eK4NDX2XIh', 'XW2NvNanJFFm25kn', '3EtMk8Gu9Qu6Gm0Q', 'tQBZbnYky5Y3gRVa', 'N30wojpqngD5fh8j', '1zd9fisOIIHQc8EG', 'vaYrY4LZL0VcYwh9', 'ZVCxV4ZCFR0uKhCd', '0zR4ad8MoQMSJ99y', 'Hsc3Z7zkvLdUoSC5', 'CQgyORymDpWMnMpg', 'iProkviesGNgdJoA', 'v6aCGTymcoYctvK4', 'CfkoFKpzq1JSJtM3', 'bzkfIM0QME7r5dVA', 'Our332eto9iQSogf', 'TU2lsmbtj5VbtUjC', '41kyo3HcglJVr2vE', 'IuHhCdjjx9hphJlI', 'xjFhIjFcu1i373L1'];

    handleStageArgs({characteristics} = {})
    {
        this.characteristics = characteristics || {};
        this.data.signId = null;
        this.data.rolledId = null;
        this.data.rolled = false;
        this.data.exp = 0;
    }

    async getStageResults(formData)
    {
        await super.getStageResults(formData);
        let sign = await warhammer.utility.findItemId(this.data.signId);
        return {
            items: [sign.toObject()],
            "system.details.experience.total": this.data.exp,
            "system.details.starsign.value": sign.name
        };
    }

    async validateSubmit()
    {
        await super.validateSubmit();
        if (!this.data.signId)
        {
            throw this.error("StarSign");
        }
    }

    async _prepareContext(options)
    {
        let context = await super._prepareContext(options);
        this.signs ??= Promise.all(this.constructor.SIGNS.map(id => warhammer.utility.findItemId(id, "trait")));
        context.signs = Object.fromEntries((await this.signs).filter(s => s).map(s => [s.id, s.name]));
        context.sign = this.data.signId ? await warhammer.utility.findItemId(this.data.signId) : null;
        context.rolledSign = this.data.rolledId ? context.signs[this.data.rolledId] : null;
        context.chosenSign = this.data.signId && this.data.signId != this.data.rolledId ? context.signs[this.data.signId] : null;
        if (context.sign)
        {
            context.signDescription = await foundry.applications.ux.TextEditor.implementation.enrichHTML(context.sign.system.description.value, {relativeTo: context.sign});
            context.characteristicChanges = this._characteristicChanges(context.sign);
        }
        return context;
    }

    async _preparePartContext(partId, context, options)
    {
        await super._preparePartContext(partId, context, options);
        if (partId == "result")
        {
            context.label = game.i18n.localize("CHARGEN.StageStarSigns");
            context.result = context.sign?.name;
            context.xp = this.data.exp;
        }
        return context;
    }

    // Characteristic changes from the sign's effects, applied to the rolled characteristics: "+2 Toughness (30 → 32)"
    _characteristicChanges(sign)
    {
        let config = game.wfrp4e.config;
        let changes = sign.effects.contents.flatMap(effect => effect.changes ?? effect.system?.changes ?? []);
        return changes.map(change =>
        {
            let key = change.key?.match(/^system\.characteristics\.(\w+)\.initial$/)?.[1];
            let value = Number(change.value);
            if (!key || !config.characteristics[key] || !value)
            {
                return null;
            }
            let current = this.characteristics[key];
            let text = `${value > 0 ? "+" : "−"}${Math.abs(value)} ${game.i18n.localize(config.characteristics[key])}`;
            if (current != undefined)
            {
                text += ` (${current} → ${current + value})`;
            }
            return {text, penalty: value < 0};
        }).filter(i => i);
    }

    // Rolled: 25 XP, as in the v1 stage
    static async _onRollStarSign()
    {
        let roll = await game.wfrp4e.tables.rollTable("star-sign");
        let sign = await warhammer.utility.findItemId(roll?.object?.documentUuid || roll?.object?.documentId || "");
        if (!sign)
        {
            return ui.notifications.error(this.error("StarSign").message);
        }
        this.data.signId = sign.id;
        this.data.rolledId = sign.id;
        this.data.rolled = true;
        this.data.exp = 25;
        this.render({force: true});
    }

    // Chosen instead of the rolled sign: no XP, going back to the rolled sign restores it
    async _chooseSign(id)
    {
        this.data.signId = id;
        this.data.exp = id == this.data.rolledId ? 25 : 0;
        this.render({force: true});
    }

    _addEventListeners()
    {
        this.element.querySelector("select[name=sign]")?.addEventListener("change", ev => this._chooseSign(ev.target.value));
    }
}

export function registerArchivesStarSign()
{
    // The module's v1 script declares `class StarSignStage extends ChargenStage` when it loads; keep a stub
    // so that script loads without errors (its v1 hook is never called any more)
    globalThis.ChargenStage ??= class ChargenStage {};

    Hooks.on("wfrp4e:createCharacterCreationStages", ({app}) =>
    {
        if (!game.modules.get(MODULE_ID)?.active || app.stages["star-sign"])
        {
            return;
        }
        // Pass the rolled characteristics (initial + advances) to the stage
        let getArgsForStage = app.getArgsForStage.bind(app);
        app.getArgsForStage = id =>
        {
            if (id != "star-sign")
            {
                return getArgsForStage(id);
            }
            let characteristics = app.stageResults.attributes?.system?.characteristics || {};
            return {characteristics: Object.fromEntries(Object.entries(characteristics).map(([key, c]) => [key, (c.initial || 0) + (c.advances || 0)]))};
        };

        app.addStage("star-sign", StarSignStage, {
            dependsOn: ["attributes"],
            order: app.stageOrder.indexOf("attributes") + 1,
            title: game.i18n.localize("CHARGEN.StageStarSigns")
        });
    });
}
