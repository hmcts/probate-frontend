'use strict';

const ValidationStep = require('app/core/steps/ValidationStep');
const validator = require("validator");
const config = require("config");
const FieldError = require("../../../../components/error");

class DeceasedName extends ValidationStep {

    static getUrl() {
        return '/deceased-name';
    }

    handlePost(ctx, errors, formdata, session) {

        if (ctx.firstName && ctx.firstName.length < 2) {
            errors.push(FieldError('firstName', 'minLength', this.resourcePath, this.generateContent({}, {}, session.language), session.language));
        } else if (ctx.firstName && ctx.firstName.length > 100) {
            errors.push(FieldError('firstName', 'maxLength', this.resourcePath, this.generateContent({}, {}, session.language), session.language));
        }

        if (ctx.lastName && ctx.lastName.length < 2) {
            errors.push(FieldError('lastName', 'minLength', this.resourcePath, this.generateContent({}, {}, session.language), session.language));
        } else if (ctx.lastName && ctx.lastName.length > 100) {
            errors.push(FieldError('lastName', 'maxLength', this.resourcePath, this.generateContent({}, {}, session.language), session.language));
        }
        ['firstName', 'lastName'].forEach((field) => {
              if (ctx[field] && validator.isURL(ctx[field], config.validUrl.options)) {
                  errors.push(FieldError(
                      field,
                      'invalid',
                      this.resourcePath,
                      this.generateContent({}, {}, session.language),
                      session.language
                  ));
              }
          });
        return [ctx, errors];
    }

    action(ctx, formdata) {
        super.action(ctx, formdata);
        delete ctx.index;
        return [ctx, formdata];
    }
}

module.exports = DeceasedName;
