'use strict';

const TestWrapper = require('test/util/TestWrapper');
const nock = require('nock');
const config = require('config');
const ExecutorsNames = require('app/steps/ui/executors/names');
const AnyExecutorsDied = require('app/steps/ui/executors/anyexecutorsdied');
const Equality = require('app/steps/ui/equality');
const TaskList = require('app/steps/ui/tasklist');
const testCommonContent = require('test/component/common/testCommonContent.js');
const caseTypes = require('app/utils/CaseTypes');
const orchestratorServiceUrl = config.services.orchestrator.url;
const getSelectionKeyFromPage = html => (html.match(/name="removeExecutorSelectionKey"\s+value="([^"]+)"/) || [])[1];

describe('executors-named', () => {
    let testWrapper, sessionData;
    const expectedNextUrlForExecNames = ExecutorsNames.getUrl();
    const expectedNextUrlForAnyExecutorsDied = AnyExecutorsDied.getUrl();
    const expectedNextUrlForEquality = Equality.getUrl();
    const expectedNextUrlForTaskList = TaskList.getUrl();

    beforeEach(() => {
        testWrapper = new TestWrapper('ExecutorsNamed');
        sessionData = {
            type: caseTypes.GOP,
            ccdCase: {
                state: 'CasePrinted',
                id: 1234567890123456
            },
            applicant: {
                'firstName': 'Bobby',
                'lastName': 'Applicant',
                'nameAsOnTheWill': 'optionYes',
                'isApplying': true,
                'isApplicant': true,
                'fullName': 'Bobby Applicant'
            },
            executors: {
                executorsNumber: 2,
                list: [
                    {
                        'fullName': 'Fred Exec One',
                        'isApplying': false
                    },
                    {
                        'fullName': 'Jeff Exec Two',
                        'isApplying': false
                    }
                ]
            }
        };
    });

    afterEach(async () => {
        nock.cleanAll();
        await testWrapper.destroy();
    });

    describe('Verify Content, Errors and Redirection', () => {
        testCommonContent.runTest('ExecutorsNamed', null, null, [], false, {type: caseTypes.GOP});

        it('test redirection to names page when selecting yes with multiple executors', (done) => {
            testWrapper.agent.post('/prepare-session/form')
                .send(sessionData)
                .end(() => {
                    const data = {executorsNamed: 'optionYes'};
                    testWrapper.testRedirect(done, data, expectedNextUrlForExecNames);
                });
        });

        it('test redirection to equality page when selecting no and applicant is sole executor', (done) => {
            sessionData.executors.list = [{'fullName': 'Bobby Applicant', 'isApplying': true, 'isApplicant': true}];
            testWrapper.agent.post('/prepare-session/form')
                .send(sessionData)
                .end(() => {
                    const data = {executorsNamed: 'optionNo'};
                    testWrapper.testRedirect(done, data, expectedNextUrlForEquality);
                });
        });

        it('test redirection to any executors died page when selecting no with additional executors', (done) => {
            testWrapper.agent.post('/prepare-session/form')
                .send(sessionData)
                .end(() => {
                    const data = {executorsNamed: 'optionNo'};
                    testWrapper.testRedirect(done, data, expectedNextUrlForAnyExecutorsDied);
                });
        });

        it('test correct content loaded on the page when lead applicant does not have an alias', (done) => {
            const contentToExclude = ['titleWithCodicil', 'hintTextWithCodicil', 'questionCheckYourAnswer'];
            testWrapper.agent.post('/prepare-session/form')
                .send(sessionData)
                .end(() => {
                    testWrapper.testContent(done, {}, contentToExclude);
                });
        });

        it('test correct content loaded on the page when lead applicant does have an alias', (done) => {
            const contentToExclude = ['titleWithCodicil', 'hintTextWithCodicil', 'questionCheckYourAnswer'];
            sessionData.executors.list[0].fullName = 'Fred Exec One';
            testWrapper.agent.post('/prepare-session/form')
                .send(sessionData)
                .end(() => {
                    testWrapper.testContent(done, {}, contentToExclude);
                });
        });

        it('test required error displayed when no answer selected after previous yes answer was saved', (done) => {
            sessionData.executors.executorsNamed = 'optionYes';
            sessionData.executors.executorName = ['Fred Exec One', 'Jeff Exec Two'];
            testWrapper.agent.post('/prepare-session/form')
                .send(sessionData)
                .end(() => {
                    const data = {};
                    testWrapper.testErrors(done, data, 'required');
                });
        });

        it('test save and close with no answer redirects to task list and preserves saved executor details', (done) => {
            sessionData.executors.executorsNamed = 'optionYes';
            sessionData.executors.executorName = ['Fred Exec One', 'Jeff Exec Two'];
            testWrapper.agent.post('/prepare-session/form')
                .send(sessionData)
                .end(() => {
                    testWrapper.agent.post('/executors-named')
                        .type('form')
                        .send({isSaveAndClose: 'true'})
                        .expect('location', expectedNextUrlForTaskList)
                        .expect(302)
                        .end(err => {
                            if (err) {
                                done(err);
                                return;
                            }
                            testWrapper.agent.get('/executors-named')
                                .expect('Content-type', /html/)
                                .end((getErr, response) => {
                                    if (getErr) {
                                        done(getErr);
                                        return;
                                    }
                                    if (!response.text.includes('Bobby Applicant') ||
                                        !response.text.includes('Jeff Exec Two')) {
                                        done(new Error('Expected saved executor details to remain visible'));
                                        return;
                                    }
                                    done();
                                });
                        });
                });
        });

        it('test required error displayed for required data', (done) => {
            testWrapper.agent.post('/prepare-session/form')
                .send(sessionData)
                .end(() => {
                    const data = {};
                    testWrapper.testErrors(done, data, 'required');
                });
        });

        it('test each additional executor remove action links to indexed confirmation route', (done) => {
            sessionData.executors.list = [
                {'fullName': 'Bobby Applicant', 'isApplying': true, 'isApplicant': true},
                {'fullName': 'Fred Exec One', 'isApplying': false},
                {'fullName': 'Jeff Exec Two', 'isApplying': false}
            ];
            testWrapper.agent.post('/prepare-session/form')
                .send(sessionData)
                .end(() => {
                    testWrapper.agent.get('/executors-named')
                        .expect('Content-type', /html/)
                        .end((err, response) => {
                            if (err) {
                                done(err);
                                return;
                            }
                            if (!response.text.includes('href="/executor-names/remove/1"') ||
                                !response.text.includes('href="/executor-names/remove/2"')) {
                                done(new Error('Expected each additional executor remove link to point to indexed confirmation route'));
                                return;
                            }
                            done();
                        });
                });
        });
    });
});

describe('remove-executor', () => {
    let testWrapper;
    let sessionData;
    const expectedNextUrl = '/executors-named';
    const removeExecutorUrl = '/executor-names/remove/2';

    beforeEach(() => {
        testWrapper = new TestWrapper('ExecutorsNamed');
        sessionData = {
            type: caseTypes.GOP,
            ccdCase: {
                state: 'CasePrinted',
                id: 1234567890123456
            },
            applicant: {
                firstName: 'Bobby',
                lastName: 'Applicant',
                nameAsOnTheWill: 'optionYes',
                isApplying: true,
                isApplicant: true,
                fullName: 'Bobby Applicant'
            },
            executors: {
                executorsNamed: 'optionYes',
                executorsNumber: 3,
                list: [
                    {'fullName': 'Bobby Applicant', 'isApplying': true, 'isApplicant': true},
                    {'fullName': 'Fred Exec One', 'isApplying': false},
                    {'fullName': 'Jeff Exec Two', 'isApplying': false}
                ]
            }
        };
    });

    afterEach(async () => {
        nock.cleanAll();
        await testWrapper.destroy();
    });

    it('test remove confirmation page displays selected executor name', (done) => {
        testWrapper.agent.post('/prepare-session/form')
            .send(sessionData)
            .end(() => {
                testWrapper.agent.get(removeExecutorUrl)
                    .expect('Content-type', /html/)
                    .expect(200)
                    .end((err, response) => {
                        if (err) {
                            done(err);
                            return;
                        }
                        if (!response.text.includes('Jeff Exec Two')) {
                            done(new Error('Expected selected executor name to be rendered on confirmation page'));
                            return;
                        }
                        done();
                    });
            });
    });

    it('test selecting no returns to executors named and leaves list unchanged', (done) => {
        testWrapper.agent.post('/prepare-session/form')
            .send(sessionData)
            .end(() => {
                testWrapper.agent.get(removeExecutorUrl).expect(200).end((getErr, getResponse) => {
                    if (getErr) {
                        done(getErr);
                        return;
                    }
                    const removeExecutorSelectionKey = getSelectionKeyFromPage(getResponse.text);
                    testWrapper.agent.post(removeExecutorUrl)
                        .type('form')
                        .send({removeExecutor: 'optionNo', removeExecutorSelectionKey})
                        .expect('location', expectedNextUrl)
                        .expect(302)
                        .end(err => {
                            if (err) {
                                done(err);
                                return;
                            }
                            testWrapper.agent.get('/executors-named')
                                .expect('Content-type', /html/)
                                .end((finalErr, response) => {
                                    if (finalErr) {
                                        done(finalErr);
                                        return;
                                    }
                                    if (!response.text.includes('Bobby Applicant') ||
                                        !response.text.includes('Fred Exec One') ||
                                        !response.text.includes('Jeff Exec Two')) {
                                        done(new Error('Expected all executors to remain after selecting No'));
                                        return;
                                    }
                                    done();
                                });
                        });
                });
            });
    });

    it('test selecting yes returns to executors named and removes selected executor', (done) => {
        testWrapper.agent.post('/prepare-session/form')
            .send(sessionData)
            .end(() => {
                testWrapper.agent.get(removeExecutorUrl).expect(200).end((getErr, getResponse) => {
                    if (getErr) {
                        done(getErr);
                        return;
                    }
                    const removeExecutorSelectionKey = getSelectionKeyFromPage(getResponse.text);
                    testWrapper.agent.post(removeExecutorUrl)
                        .type('form')
                        .send({removeExecutor: 'optionYes', removeExecutorSelectionKey})
                        .expect('location', expectedNextUrl)
                        .expect(302)
                        .end(err => {
                            if (err) {
                                done(err);
                                return;
                            }
                            testWrapper.agent.get('/executors-named')
                                .expect('Content-type', /html/)
                                .end((finalErr, response) => {
                                    if (finalErr) {
                                        done(finalErr);
                                        return;
                                    }
                                    if (!response.text.includes('Bobby Applicant') ||
                                        !response.text.includes('Fred Exec One') ||
                                        response.text.includes('Jeff Exec Two')) {
                                        done(new Error('Expected only the selected executor to be removed'));
                                        return;
                                    }
                                    done();
                                });
                        });
                });
            });
    });

    it('test missing answer shows required error and removes nobody', (done) => {
        testWrapper.agent.post('/prepare-session/form')
            .send(sessionData)
            .end(() => {
                testWrapper.agent.get(removeExecutorUrl).expect(200).end((getErr, getResponse) => {
                    if (getErr) {
                        done(getErr);
                        return;
                    }
                    const removeExecutorSelectionKey = getSelectionKeyFromPage(getResponse.text);
                    testWrapper.agent.post(removeExecutorUrl)
                        .type('form')
                        .send({removeExecutorSelectionKey})
                        .expect(200)
                        .end((err, response) => {
                            if (err) {
                                done(err);
                                return;
                            }
                            if (!response.text.includes('if you want to remove Jeff Exec Two')) {
                                done(new Error('Expected required error for missing confirmation answer'));
                                return;
                            }
                            done();
                        });
                });
            });
    });

    it('test missing answer after previous confirmation still shows required error', (done) => {
        sessionData.executors.removeExecutor = 'optionYes';
        testWrapper.agent.post('/prepare-session/form')
            .send(sessionData)
            .end(() => {
                testWrapper.agent.get(removeExecutorUrl).expect(200).end((getErr, getResponse) => {
                    if (getErr) {
                        done(getErr);
                        return;
                    }
                    const removeExecutorSelectionKey = getSelectionKeyFromPage(getResponse.text);
                    testWrapper.agent.post(removeExecutorUrl)
                        .type('form')
                        .send({removeExecutorSelectionKey})
                        .expect(200)
                        .end((err, postResponse) => {
                            if (err) {
                                done(err);
                                return;
                            }
                            if (!postResponse.text.includes('if you want to remove Jeff Exec Two')) {
                                done(new Error('Expected required error after missing answer with prior confirmation'));
                                return;
                            }
                            testWrapper.agent.get('/executors-named')
                                .expect('Content-type', /html/)
                                .end((finalErr, response) => {
                                    if (finalErr) {
                                        done(finalErr);
                                        return;
                                    }
                                    if (!response.text.includes('Bobby Applicant') ||
                                        !response.text.includes('Fred Exec One') ||
                                        !response.text.includes('Jeff Exec Two')) {
                                        done(new Error('Expected executor list to remain unchanged after missing answer'));
                                        return;
                                    }
                                    done();
                                });
                        });
                });
            });
    });

    it('test stale key cannot remove another executor when names are identical', (done) => {
        const firstExecutorUrl = '/executor-names/remove/1';
        const secondExecutorUrl = '/executor-names/remove/2';
        sessionData.executors.list = [
            {'fullName': 'Bobby Applicant', 'isApplying': true, 'isApplicant': true},
            {'fullName': 'Alex Executor', 'isApplying': false},
            {'fullName': 'Alex Executor', 'isApplying': false}
        ];
        testWrapper.agent.post('/prepare-session/form')
            .send(sessionData)
            .end(() => {
                testWrapper.agent.get(firstExecutorUrl).expect(200).end((firstGetErr, firstGetResponse) => {
                    if (firstGetErr) {
                        done(firstGetErr);
                        return;
                    }
                    const firstSelectionKey = getSelectionKeyFromPage(firstGetResponse.text);
                    testWrapper.agent.get(secondExecutorUrl).expect(200).end(secondGetErr => {
                        if (secondGetErr) {
                            done(secondGetErr);
                            return;
                        }
                        testWrapper.agent.post(secondExecutorUrl)
                            .type('form')
                            .send({removeExecutor: 'optionYes', removeExecutorSelectionKey: firstSelectionKey})
                            .expect(200)
                            .end((staleErr, staleResponse) => {
                                if (staleErr) {
                                    done(staleErr);
                                    return;
                                }
                                if (!staleResponse.text.includes('problem with the executor you are trying to remove')) {
                                    done(new Error('Expected stale confirmation validation error for duplicate executor names'));
                                    return;
                                }
                                testWrapper.agent.get('/executors-named')
                                    .expect('Content-type', /html/)
                                    .end((finalErr, response) => {
                                        if (finalErr) {
                                            done(finalErr);
                                            return;
                                        }
                                        if (!response.text.includes('Bobby Applicant') ||
                                            !response.text.includes('Alex Executor')) {
                                            done(new Error('Expected duplicate-name executors to remain protected'));
                                            return;
                                        }
                                        done();
                                    });
                            });

                            it('test stale confirmation from another application is rejected', (done) => {
                                const appAUrl = '/executor-names/remove/1';
                                const appASession = JSON.parse(JSON.stringify(sessionData));
                                appASession.ccdCase.id = 1111111111111111;
                                appASession.executors.list = [
                                    {'fullName': 'Bobby Applicant', 'isApplying': true, 'isApplicant': true},
                                    {'fullName': 'Alex Executor', 'isApplying': false}
                                ];
                                const appBSession = JSON.parse(JSON.stringify(sessionData));
                                appBSession.ccdCase.id = 2222222222222222;
                                appBSession.executors.list = [
                                    {'fullName': 'Bobby Applicant', 'isApplying': true, 'isApplicant': true},
                                    {'fullName': 'Alex Executor', 'isApplying': false}
                                ];

                                testWrapper.agent.post('/prepare-session/form')
                                    .send(appASession)
                                    .end(() => {
                                        testWrapper.agent.get(appAUrl).expect(200).end((appAErr, appAResponse) => {
                                            if (appAErr) {
                                                done(appAErr);
                                                return;
                                            }
                                            const appASelectionKey = getSelectionKeyFromPage(appAResponse.text);
                                            testWrapper.agent.post('/prepare-session/form')
                                                .send(appBSession)
                                                .end(() => {
                                                    testWrapper.agent.post(appAUrl)
                                                        .type('form')
                                                        .send({removeExecutor: 'optionYes', removeExecutorSelectionKey: appASelectionKey})
                                                        .expect(200)
                                                        .end((submitErr, submitResponse) => {
                                                            if (submitErr) {
                                                                done(submitErr);
                                                                return;
                                                            }
                                                            if (!submitResponse.text.includes('problem with the executor you are trying to remove')) {
                                                                done(new Error('Expected stale confirmation to be rejected after application switch'));
                                                                return;
                                                            }
                                                            testWrapper.agent.get('/executors-named')
                                                                .expect('Content-type', /html/)
                                                                .end((finalErr, finalResponse) => {
                                                                    if (finalErr) {
                                                                        done(finalErr);
                                                                        return;
                                                                    }
                                                                    if (!finalResponse.text.includes('Alex Executor')) {
                                                                        done(new Error('Expected switched application executor list to remain unchanged'));
                                                                        return;
                                                                    }
                                                                    done();
                                                                });
                                                        });
                                                });
                                        });
                                    });
                            });
                    });
                });
            });
    });

    it('test repeated submission cannot remove another executor', (done) => {
        const selectedExecutorUrl = '/executor-names/remove/1';
        testWrapper.agent.post('/prepare-session/form')
            .send(sessionData)
            .end(() => {
                testWrapper.agent.get(selectedExecutorUrl).expect(200).end((getErr, getResponse) => {
                    if (getErr) {
                        done(getErr);
                        return;
                    }
                    const selectedExecutorKey = getSelectionKeyFromPage(getResponse.text);
                    testWrapper.agent.post(selectedExecutorUrl)
                        .type('form')
                        .send({removeExecutor: 'optionYes', removeExecutorSelectionKey: selectedExecutorKey})
                        .expect('location', expectedNextUrl)
                        .expect(302)
                        .end(firstErr => {
                            if (firstErr) {
                                done(firstErr);
                                return;
                            }
                            testWrapper.agent.post(selectedExecutorUrl)
                                .type('form')
                                .send({removeExecutor: 'optionYes', removeExecutorSelectionKey: selectedExecutorKey})
                                .expect(200)
                                .end((secondErr, secondResponse) => {
                                    if (secondErr) {
                                        done(secondErr);
                                        return;
                                    }
                                    if (!secondResponse.text.includes('problem with the executor you are trying to remove')) {
                                        done(new Error('Expected stale confirmation validation error on repeated submission'));
                                        return;
                                    }
                                    testWrapper.agent.get('/executors-named')
                                        .expect('Content-type', /html/)
                                        .end((finalErr, response) => {
                                            if (finalErr) {
                                                done(finalErr);
                                                return;
                                            }
                                            if (!response.text.includes('Bobby Applicant') ||
                                                !response.text.includes('Jeff Exec Two') ||
                                                response.text.includes('Fred Exec One')) {
                                                done(new Error('Expected only the originally selected executor to be removed'));
                                                return;
                                            }
                                            done();
                                        });
                                });
                        });
                });
            });
    });

    it('test failed persistence invalidates confirmation and prevents retry removal', (done) => {
        sessionData.ccdCase.state = 'Pending';
        const selectedExecutorUrl = '/executor-names/remove/1';
        nock(orchestratorServiceUrl)
            .post(`/forms/case/${sessionData.ccdCase.id}`)
            .reply(500, {message: 'failed persist'});

        testWrapper.agent.post('/prepare-session/form')
            .send(sessionData)
            .end(() => {
                testWrapper.agent.post('/prepare-session-field/regId/123456')
                    .end(() => {
                        testWrapper.agent.get(selectedExecutorUrl).expect(200).end((getErr, getResponse) => {
                            if (getErr) {
                                done(getErr);
                                return;
                            }
                            const selectedExecutorKey = getSelectionKeyFromPage(getResponse.text);
                            testWrapper.agent.post(selectedExecutorUrl)
                                .type('form')
                                .send({removeExecutor: 'optionYes', removeExecutorSelectionKey: selectedExecutorKey})
                                .expect(200)
                                .end((firstErr, firstResponse) => {
                                    if (firstErr) {
                                        done(firstErr);
                                        return;
                                    }
                                    if (!firstResponse.text.includes('Return to') ||
                                        !firstResponse.text.includes('My applications') ||
                                        firstResponse.text.includes('name="removeExecutor"') ||
                                        firstResponse.text.includes('name="removeExecutorSelectionKey"')) {
                                        done(new Error('Expected first failed persistence response to show recovery guidance without actionable confirmation form'));
                                        return;
                                    }
                                    testWrapper.agent.post(selectedExecutorUrl)
                                        .type('form')
                                        .send({removeExecutor: 'optionYes', removeExecutorSelectionKey: selectedExecutorKey})
                                        .expect(200)
                                        .end((secondErr, secondResponse) => {
                                            if (secondErr) {
                                                done(secondErr);
                                                return;
                                            }
                                            if (!secondResponse.text.includes('problem with the executor you are trying to remove')) {
                                                done(new Error('Expected stale confirmation error on retry after failed persistence'));
                                                return;
                                            }
                                            if (!secondResponse.text.includes('/dashboard')) {
                                                done(new Error('Expected recovery route to My applications after failed persistence retry'));
                                                return;
                                            }
                                            if (secondResponse.text.includes('name="removeExecutor"') ||
                                                secondResponse.text.includes('name="removeExecutorSelectionKey"') ||
                                                secondResponse.text.includes('undefined')) {
                                                done(new Error('Expected retry page to stay in recovery mode with no actionable confirmation form'));
                                                return;
                                            }
                                            done();
                                        });
                                });
                        });
                    });
            });
    });
});
