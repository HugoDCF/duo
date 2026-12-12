"""Génère le Raccourci « DuO Sommeil » (plist XML non signé)."""
import plistlib, uuid, sys

PERSON = sys.argv[1] if len(sys.argv) > 1 else 'hugo'
OUT = sys.argv[2] if len(sys.argv) > 2 else '/home/user/work/DuO Sommeil.xml'
KEY = 'AIzaSyB7Q6HEcTuBhyykFbz4kCjkCBtrJvKB3cA'
SIGNIN = f'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key={KEY}'
DOC = f'https://firestore.googleapis.com/v1/projects/duo-app-2466c/databases/(default)/documents/people/{PERSON}/data/sante'
OBJ = '￼'
U = lambda: str(uuid.uuid4()).upper()

def tok(parts):
    """parts: liste de str ou dict d'attachement -> WFTextTokenString"""
    s, att = '', {}
    for p in parts:
        if isinstance(p, str):
            s += p
        else:
            att[f'{{{len(s)}, 1}}'] = p
            s += OBJ
    v = {'string': s}
    if att:
        v['attachmentsByRange'] = att
    return {'Value': v, 'WFSerializationType': 'WFTextTokenString'}

def out(uuid_, name):
    return {'OutputUUID': uuid_, 'OutputName': name, 'Type': 'ActionOutput'}

def attach(uuid_, name):
    return {'Value': out(uuid_, name), 'WFSerializationType': 'WFTextTokenAttachment'}

def item(prop, iso=False):
    ag = [{'Type': 'WFPropertyVariableAggrandizement', 'PropertyName': prop}]
    if iso:
        ag.append({'Type': 'WFDateFormatVariableAggrandizement', 'WFDateFormatStyle': 'ISO 8601', 'WFISO8601IncludeTime': True})
    return {'Type': 'Variable', 'VariableName': 'Repeat Item', 'Aggrandizements': ag}

def headers(pairs):
    items = [{'WFItemType': 0, 'WFKey': tok([k]), 'WFValue': tok(v)} for k, v in pairs]
    return {'Value': {'WFDictionaryFieldValueItems': items}, 'WFSerializationType': 'WFDictionaryFieldValue'}

def act(ident, **p):
    return {'WFWorkflowActionIdentifier': ident, 'WFWorkflowActionParameters': p}

u_code, u_find, u_end, u_comb, u_j1, u_r1, u_tok, u_j2, u_r2, u_txt = (U() for _ in range(10))
grp = U()
actions = [
    # 0 : code DuO (demandé à l'installation)
    act('is.workflow.actions.gettext', UUID=u_code, WFTextActionText=tok([''])),
    # 1 : nuits dans Santé (les 60 échantillons de sommeil les plus récents)
    act('is.workflow.actions.filter.health.quantity', UUID=u_find,
        WFContentItemFilter={'Value': {'WFActionParameterFilterPrefix': 1, 'WFContentPredicateBoundedDate': False,
            'WFActionParameterFilterTemplates': [{'Bounded': True, 'Operator': 4, 'Property': 'Type', 'Removable': False,
                'Values': {'Enumeration': {'Value': 'Sleep', 'WFSerializationType': 'WFStringSubstitutableState'}}}]},
            'WFSerializationType': 'WFContentPredicateTableTemplate'},
        WFContentItemSortProperty='Start Date', WFContentItemSortOrder='Latest First',
        WFContentItemLimitEnabled=True, WFContentItemLimitNumber=60.0),
    # 2-4 : une ligne par échantillon « Valeur;début;fin »
    act('is.workflow.actions.repeat.each', GroupingIdentifier=grp, WFControlFlowMode=0, WFInput=attach(u_find, 'Health Samples')),
    act('is.workflow.actions.gettext', UUID=U(), WFTextActionText=tok([item('Value'), ';', item('Start Date', True), ';', item('End Date', True)])),
    act('is.workflow.actions.repeat.each', UUID=u_end, GroupingIdentifier=grp, WFControlFlowMode=2),
    # 5 : tout sur une ligne, séparé par ##
    act('is.workflow.actions.text.combine', UUID=u_comb, text=attach(u_end, 'Repeat Results'),
        WFTextSeparator='Custom', WFTextCustomSeparator='##'),
    # 6-8 : connexion au compte DuO
    act('is.workflow.actions.gettext', UUID=u_j1, WFTextActionText=tok(
        ['{"email":"' + PERSON + '@duo-app.invalid","password":"', out(u_code, 'Text'), '","returnSecureToken":true}'])),
    act('is.workflow.actions.downloadurl', UUID=u_r1, WFURL=tok([SIGNIN]), WFHTTPMethod='POST', WFHTTPBodyType='File',
        WFRequestVariable=attach(u_j1, 'Text'), WFHTTPHeaders=headers([('Content-Type', ['application/json'])]),
        ShowHeaders=True),
    act('is.workflow.actions.getvalueforkey', UUID=u_tok, WFGetDictionaryValueType='Value',
        WFDictionaryKey=tok(['idToken']), WFInput=attach(u_r1, 'Contents of URL')),
    # 9-10 : envoi de la nuit à DuO
    act('is.workflow.actions.gettext', UUID=u_j2, WFTextActionText=tok(
        ['{"fields":{"v":{"stringValue":"', out(u_comb, 'Combined Text'), '"}}}'])),
    act('is.workflow.actions.downloadurl', UUID=u_r2, WFURL=tok([DOC]), WFHTTPMethod='PATCH', WFHTTPBodyType='File',
        WFRequestVariable=attach(u_j2, 'Text'),
        WFHTTPHeaders=headers([('Content-Type', ['application/json']), ('Authorization', ['Bearer ', out(u_tok, 'Dictionary Value')])]),
        ShowHeaders=True),
    # 11 : petit message pour voir que ça a marché
    act('is.workflow.actions.notification', UUID=U(), WFNotificationActionTitle='DuO', WFNotificationActionBody=tok(['Nuit envoyée à DuO']),
        WFNotificationActionSound=False),
]
wf = {
    'WFWorkflowActions': actions,
    'WFWorkflowClientVersion': '2700.0.4',
    'WFWorkflowMinimumClientVersion': 900,
    'WFWorkflowMinimumClientVersionString': '900',
    'WFWorkflowIcon': {'WFWorkflowIconGlyphNumber': 59446, 'WFWorkflowIconStartColor': 431817727},
    'WFWorkflowImportQuestions': [{'ActionIndex': 0, 'Category': 'Parameter', 'DefaultValue': '',
                                   'ParameterKey': 'WFTextActionText', 'Text': 'Ton code DuO (celui pour te connecter à l’app)'}],
    'WFWorkflowInputContentItemClasses': [],
    'WFWorkflowOutputContentItemClasses': [],
    'WFWorkflowTypes': [],
    'WFWorkflowHasShortcutInputVariables': False,
}
with open(OUT, 'wb') as f:
    plistlib.dump(wf, f, fmt=plistlib.FMT_XML)
print(OUT)
