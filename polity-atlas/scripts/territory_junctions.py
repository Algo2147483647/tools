"""Store inland paths and their endpoints on the independent coastline."""
def junction_document(doc, lengths, flipped=()):
    def anchor(part, end):
        k=part['lineId']; loc=part[end]; i=loc['segment']; f=loc['fraction']
        if k in flipped:
            i=lengths[k]-i
            if f:i-=1;f=1-f
        return dict(lineId=k,segment=i,fraction=f)
    def backward(p):
        return (p['direction']=='reverse') != (p['lineId'] in flipped)
    def ring(parts):
        coasts=[p for p in parts if p['type']=='coast']
        if not coasts:return {'coordinates':parts[0]['coordinates']}
        boundaries=[i for i,p in enumerate(parts) if p['type']=='boundary']
        if not boundaries:return {'island':coasts[0]['lineId']}
        cuts=[]
        for i in boundaries:
            before=parts[i-1];after=parts[(i+1)%len(parts)]
            cuts.append({'start':anchor(before,'to'),'interior':parts[i].get('interiorCoordinates',[]),'end':anchor(after,'from'),'back':backward(after)})
        if all(c['back'] for c in cuts):
            cuts=[dict(start=c['end'],end=c['start'],interior=c['interior'][::-1],back=False) for c in reversed(cuts)]
        for c in cuts:
            if not c['back']:del c['back']
        return {'cuts':cuts}
    return {**doc,'schemaVersion':2,'polygons':[{'outer':ring(p['outer']),'holes':[ring(h) for h in p['holes']]} for p in doc['polygons']]}
