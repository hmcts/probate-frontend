'use strict';

const {get, sortBy} = require('lodash');
const config = require('config');
const logger = require('app/components/logger')('Init');
const ServiceMapper = require('app/utils/ServiceMapper');
const caseTypes = require('app/utils/CaseTypes');
const ExecutorsWrapper = require('app/wrappers/Executors');
const ScreenerValidation = require('app/utils/ScreenerValidation');
const screenerValidation = new ScreenerValidation();

const initDashboard = (req, res, next) => {
    const session = req.session;
    const formdata = session.form;
    const formData = ServiceMapper.map(
        'FormData',
        [config.services.orchestrator.url, req.sessionID]
    );

    formData.getAll(req.authToken, req.session.serviceAuthorization)
        .then(result => {
            if (result.applications && result.applications.length) {
                logger.info('Retrieved Cases = ' + JSON.stringify(result.applications));
                if (allEligibilityQuestionsPresent(formdata, req.session.featureToggles)) {
                    if (!result.applications.some(application => application.ccdCase.state === 'Pending' && !application.deceasedFullName && application.caseType === caseTypes.getProbateType(formdata.caseType))) {
                        createNewApplication(req, res, formdata, formData, result, next);
                    } else {
                        delete formdata.caseType;
                        delete formdata.screeners;
                        renderDashboard(req, result, next);
                    }
                } else {
                    delete formdata.caseType;
                    delete formdata.screeners;
                    renderDashboard(req, result, next);
                }
            } else if (allEligibilityQuestionsPresent(formdata, req.session.featureToggles)) {
                createNewApplication(req, res, formdata, formData, result, next);
            } else {
                res.redirect('/start-eligibility');
            }
        })
        .catch(err => {
            logger.error(`Error while getting applications: ${err}`);
        });
};

const createNewApplication = (req, res, formdata, formData, result, next) => {
    const eventDescription = formdata.eventDescription;
    const screenersCompleted = formdata.caseType &&
        formdata.caseType === caseTypes.GOP ? eventDescription === 'Page completed: mental-capacity' : eventDescription === 'Page completed: related-to-deceased';
    cleanupSession(req.session, true, true);
    formData.postNew(req.authToken, req.session.serviceAuthorization, req.session.form.caseType)
        .then(result => {
            logger.info('Retrieved cases after new case created = ' + JSON.stringify(result.applications));
            delete formdata.caseType;
            delete formdata.screeners;
            if (screenersCompleted) {
                renderTaskList(req, res, result, next);
            } else {
                renderDashboard(req, result, next);
            }

        })
        .catch(err => {
            logger.error(`Error while getting applications: ${err}`);
        });
};

const allEligibilityQuestionsPresent = (formdata, featureToggles) => {
    if (!(formdata.screeners && formdata.screeners.left)) {
        return false;
    }

    const screeners = formdata.screeners;
    const journeyType = screeners.left === 'optionNo' ? 'intestacy' : 'probate';
    const eligibilityQuestionsList = screenerValidation.getScreeners(journeyType, formdata, featureToggles);
    const screenerKeys = Object.keys(screeners);

    return Object.entries(eligibilityQuestionsList).every(([key, expectedValue]) => {
        if (!screenerKeys.includes(key)) {
            return false;
        }
        const actualValue = screeners[key];
        if (Array.isArray(expectedValue)) {
            return expectedValue.includes(actualValue);
        }

        return actualValue === expectedValue;
    });
};

const renderDashboard = (req, result, next) => {
    delete req.session.form.caseType;
    delete req.session.form.screeners;

    if (result.applications && result.applications.length) {
        cleanupSession(req.session);
    }

    logger.info('Dashboard Cases = ' + JSON.stringify(result.applications));
    req.session.form.applications = sortBy(result.applications, 'ccdCase.id');
    next();
};

const renderTaskList = (req, res, result, next) => {
    delete req.session.form.caseType;
    delete req.session.form.screeners;
    const description = req.session.form.eventDescription;
    if (result.applications && result.applications.length) {
        cleanupSession(req.session);
    }

    logger.info('TaskList Cases = ' + JSON.stringify(result.applications));
    req.session.form.applications = sortBy(result.applications, 'ccdCase.id');
    result.applications.forEach(application => {
        if (application.ccdCase.state === 'Pending' && application.deceasedFullName === '') {
            req.session.form.ccdCase = application.ccdCase;
            req.session.form.caseType = application.caseType;
        }
    });
    const screenersCompleted = req.session.form.caseType &&
    req.session.form.caseType === 'PA' ? description === 'Page completed: mental-capacity' : description === 'Page completed: related-to-deceased';
    getCase(req, res, next, false, screenersCompleted);
};

const getCase = (req, res, next, checkDeclarationStatuses, screenersCompleted = false) => {
    const session = req.session;
    const redirectingFromDashboard = !(/^\/task-list(\?lng=(cy|en))?$/).test(req.originalUrl);
    let ccdCaseId;
    let probateType;

    if (redirectingFromDashboard) {
        ccdCaseId = req.originalUrl.split('/')[2];
        if (ccdCaseId) {
            ccdCaseId = ccdCaseId.split('?')[0];
        }

        probateType = req.originalUrl.split('/')[2];
        if (probateType) {
            probateType = probateType.split('?')[1];

            if (probateType) {
                probateType = probateType.split('=')[1];
            }
        }
    } else {
        ccdCaseId = req.session.form.ccdCase.id;
    }
    if (screenersCompleted) {
        probateType = req.session.form.caseType;
        ccdCaseId = req.session.form.ccdCase.id;
    }

    logger.info(`Current Case = ${ccdCaseId}`);
    if (!probateType && req.session.form.caseType) {
        probateType = caseTypes.getProbateType(req.session.form.caseType);
    }

    if (ccdCaseId && probateType) {
        const formData = ServiceMapper.map(
            'FormData',
            [config.services.orchestrator.url, req.sessionID]
        );

        formData.get(req.authToken, req.session.serviceAuthorization, ccdCaseId, probateType)
            .then(result => {
                if (redirectingFromDashboard || screenersCompleted) {
                    session.form = result;
                    session.removeExecutorRecoveryReloaded = {caseId: result?.ccdCase?.id};
                    delete session.removeExecutorRecoveryRequired;
                    delete session.removeExecutorLastSelectedName;
                    delete session.removeExecutorConfirmation;
                    delete session.removeExecutorListContext;
                    delete session.removeExecutorRollback;
                    res.redirect('/task-list');
                } else {
                    if (checkDeclarationStatuses) {
                        session.form = populateDeclarationFlags(result, session.form);
                    }
                    next();
                }
            })
            .catch(err => {
                logger.error(`Error while getting the case: ${err}`);
                res.redirect('/errors/404');
            });
    } else {
        res.redirect('/dashboard');
    }
};

const getDeclarationStatuses = (req, res, next) => {
    const formdata = req.session.form;
    const executorsWrapper = new ExecutorsWrapper(formdata.executors);
    const hasMultipleApplicants = executorsWrapper.hasMultipleApplicants();
    if ((get(formdata, 'declaration.declarationCheckbox', false)).toString() === 'true' && hasMultipleApplicants) {
        getCase(req, res, next, true);
    } else {
        next();
    }
};

const populateDeclarationFlags = (result, formdata) => {
    formdata.executorsDeclarations = [];

    result.executors.list
        .forEach((executor, index) => {
            if (!executor.isApplicant && executor.isApplying) {
                const executorAgreed = get(executor, 'executorAgreed', null);
                let agreed;
                if (executorAgreed === null) {
                    agreed = 'notDeclared';
                } else {
                    formdata.executors.list[index].executorAgreed = executorAgreed;
                    agreed = executorAgreed === 'optionYes' ? 'agreed' : 'disagreed';
                }
                formdata.executorsDeclarations.push({
                    executorName: executor.fullName,
                    agreed: agreed
                });
            }
        });

    return formdata;
};

const cleanupSession = (session, retainCaseType = false, retainEventDescription = false) => {
    const retainedList = [
        'applicantEmail',
        'payloadVersion',
        'userLoggedIn'
    ];
    if (retainCaseType) {
        retainedList.push('caseType');
    }
    if (retainEventDescription) {
        retainedList.push('eventDescription');
    }
    Object.keys(session.form).forEach((key) => {
        if (!retainedList.includes(key)) {
            delete session.form[key];
        }
    });
};

module.exports.initDashboard = initDashboard;
module.exports.getCase = getCase;
module.exports.renderTaskList = renderTaskList;
module.exports.getDeclarationStatuses = getDeclarationStatuses;
