export type BedCardRoomType =
  | 'rescue'
  | 'observation'
  | 'resuscitation'
  | 'fever-observation'
  | 'waiting-observation'
  | 'waiting-rescue';

export type BedCardPatientNumberMode = string | number;

export type BedCardValue = string | number | boolean | null | undefined;

export type BedCardRecord = {
  bedid?: BedCardValue;
  bedNum?: BedCardValue;
  emgSeq?: BedCardValue;
  emgDepCod?: BedCardValue;
  type?: BedCardValue;
  cstDspCod?: BedCardValue;
  hlNum?: BedCardValue;
  wsNum?: BedCardValue;
  timeHour?: BedCardValue;
  max24hzlflag?: BedCardValue;
  outTime?: BedCardValue;
  sexNam?: BedCardValue;
  cstNam?: BedCardValue;
  age?: BedCardValue;
  vstCad?: BedCardValue;
  preDgnCod?: BedCardValue;
  hisYsZd?: BedCardValue;
  binganhao?: BedCardValue;
  sqlInpatientNum?: BedCardValue;
  emgDat?: BedCardValue;
  preUsrNam?: BedCardValue;
  emgFkCodName?: BedCardValue;
  latestVitalLoaded?: BedCardValue;
  latestVitalRecordedAt?: BedCardValue;
  latestHeartRate?: BedCardValue;
  latestOxygenSaturation?: BedCardValue;
  latestSystolicPressure?: BedCardValue;
  latestDiastolicPressure?: BedCardValue;
  latestTemperature?: BedCardValue;
  [key: string]: BedCardValue;
};

export type BedCardSelectedDetail = {
  bed: BedCardRecord;
  index: number;
  key: string;
};

export type BedCardDragDetail = BedCardSelectedDetail;

export type BedCardDropDetail = {
  sourceBed: BedCardRecord;
  sourceIndex: number;
  sourceKey: string;
  targetBed: BedCardRecord;
  targetIndex: number;
  targetKey: string;
};

export type BedCardCopyDetail = {
  bed: BedCardRecord;
  visitCard: string;
};
